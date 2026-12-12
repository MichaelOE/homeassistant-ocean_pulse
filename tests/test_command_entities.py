"""Accepted commands start faster polling; failed submissions never do."""
import importlib.util
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import AsyncMock, Mock

ROOT=Path(__file__).parents[1]
PACKAGE='command_entities_test'
class Base:
    def __init__(self, coordinator, *args):
        self.coordinator=coordinator
        self.hass=object()
    def async_write_ha_state(self): pass
    def _handle_coordinator_update(self): pass
    @property
    def available(self): return getattr(self.coordinator, "last_update_success", True)
class Entity: pass
class AuthenticationError(Exception): pass
class HomeAssistantError(Exception): pass
package=types.ModuleType(PACKAGE)
package.__path__=[str(ROOT/'custom_components/ocean_pulse')]
for key in ('OceanPulseBaseEntity','OceanPulseButtonEntityDescription','OceanPulseSwitchEntityDescription','OceanPulseCoordinator','OceanPulseSelectEntityDescription','OceanPulseClimateSelectEntityDescription','OceanPulseNumberEntityDescription'):
    setattr(package,key,Base)
sys.modules[PACKAGE]=package
sys.modules[PACKAGE+'.api']=types.SimpleNamespace(AuthenticationError=AuthenticationError,OceanPulseAPI=object)
sys.modules[PACKAGE+'.entities_button']=types.SimpleNamespace(BUTTON_ENTITIES=[])
sys.modules[PACKAGE+'.entities_select']=types.SimpleNamespace(SELECTS=[],CLIMATE_SELECTS=[])
sys.modules[PACKAGE+'.entities_switch']=types.SimpleNamespace(SWITCHES=[])
sys.modules[PACKAGE+'.entities_number']=types.SimpleNamespace(NUMBERS=[])
for name in ('homeassistant','homeassistant.components','homeassistant.components.button','homeassistant.components.switch','homeassistant.components.select','homeassistant.components.number','homeassistant.config_entries','homeassistant.core','homeassistant.exceptions','homeassistant.helpers','homeassistant.helpers.entity_platform'):
    sys.modules.setdefault(name,types.ModuleType(name))
sys.modules['homeassistant.components.button'].ButtonEntity=Entity
sys.modules['homeassistant.components.switch'].SwitchEntity=Entity
sys.modules['homeassistant.components.select'].SelectEntity=Entity
sys.modules['homeassistant.components.number'].NumberEntity=Entity
sys.modules['homeassistant.config_entries'].ConfigEntry=object
sys.modules['homeassistant.core'].HomeAssistant=object
sys.modules['homeassistant.core'].callback=lambda fn:fn
sys.modules['homeassistant.exceptions'].HomeAssistantError=HomeAssistantError
sys.modules['homeassistant.helpers.entity_platform'].AddEntitiesCallback=object
sys.modules['homeassistant.helpers'].entity_registry=types.SimpleNamespace()

def load(name):
    spec=importlib.util.spec_from_file_location(PACKAGE+'.'+name,ROOT/'custom_components/ocean_pulse'/f'{name}.py')
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);return module
button=load('button');switch=load('switch');select=load('select');number=load('number')

class CommandEntityTests(unittest.IsolatedAsyncioTestCase):
    def coordinator(self):
        events=[]
        async def send(*args): events.append('submitted')
        async def refresh(): events.append('refresh')
        coordinator=types.SimpleNamespace(vin='synthetic',alias='synthetic',data={},async_end_command_polling=Mock(),api=types.SimpleNamespace(send_command=AsyncMock(side_effect=send)),async_begin_command_polling=Mock(side_effect=lambda *args:events.append('burst')),async_request_refresh=AsyncMock(side_effect=refresh))
        return coordinator,events
    async def test_buttons_start_window_before_immediate_refresh(self):
        c,events=self.coordinator();e=button.OceanPulseButton(c,types.SimpleNamespace(key='doors_lock',name='Lock',command='lock',command_data={}))
        await e.async_press();self.assertEqual(events,['submitted','burst','refresh'])
    async def test_switches_start_window_before_immediate_refresh(self):
        c,events=self.coordinator();e=switch.OceanPulseSwitch(c,types.SimpleNamespace(key='steering_wheel_heat',name='Wheel',command='heat',state_key='STEERING_WHEEL_HEAT',is_on_fn=bool))
        await e.async_turn_on();self.assertEqual(events,['submitted','burst','refresh'])
    async def test_failed_commands_do_not_start_window_or_refresh(self):
        for cls in (button.OceanPulseButton,switch.OceanPulseSwitch):
            c,_=self.coordinator();c.api.send_command=AsyncMock(side_effect=RuntimeError('synthetic failure'))
            e=cls(c,types.SimpleNamespace(key='test',name='test',command='test',command_data={},state_key='TEST',is_on_fn=bool))
            with self.assertRaises(HomeAssistantError):
                if cls is button.OceanPulseButton:await e.async_press()
                else:await e.async_turn_on()
            c.async_begin_command_polling.assert_not_called();c.async_request_refresh.assert_not_awaited()

    async def test_seat_feedback_attributes_remain_reported_until_confirmed(self):
        c,events=self.coordinator();c.data={"SEAT_HEAT_DRIVER":4}
        e=select.OceanPulseSelect(c,types.SimpleNamespace(key="seat_heat_driver",state_key="SEAT_HEAT_DRIVER",levels={4:"Off",3:"Low",2:"Medium",1:"High"},command="seat",data_key="level"))
        await e.async_select_option("High")
        self.assertEqual(events,["submitted","burst","refresh"])
        c.api.send_command.assert_awaited_once_with("synthetic","seat",{"level":1})
        self.assertEqual(e.current_option,"High")
        self.assertEqual(e.extra_state_attributes,{"command_pending":True,"reported_state":"Off"})
        c.data["SEAT_HEAT_DRIVER"]=1;e._handle_coordinator_update()
        self.assertEqual(e.extra_state_attributes,{"command_pending":False,"reported_state":"High"})
        c.async_end_command_polling.assert_called_once_with("seat_heat_driver")

    async def test_wheel_feedback_separates_requested_and_reported_state(self):
        c,_=self.coordinator();c.data={"STEERING_WHEEL_HEAT":0}
        e=switch.OceanPulseSwitch(c,types.SimpleNamespace(key="steering_wheel_heat",state_key="STEERING_WHEEL_HEAT",command="heat",is_on_fn=bool))
        await e.async_turn_on()
        self.assertTrue(e.is_on)
        self.assertEqual(e.extra_state_attributes,{"command_pending":True,"reported_state":"off"})
        c.data["STEERING_WHEEL_HEAT"]=1;e._handle_coordinator_update()
        self.assertFalse(e.extra_state_attributes["command_pending"])
        c.async_end_command_polling.assert_called_once_with("steering_wheel_heat")

    async def test_climate_starts_fast_polling_and_waits_for_running_feedback(self):
        c,events=self.coordinator();c.data={"CLIMATE_ON":0}
        e=select.OceanPulseClimateSelect(c,types.SimpleNamespace(key="cabin_climate",state_key="CLIMATE_ON",durations=(5,15,30),on_command="start",off_command="stop"))
        await e.async_select_option("30 min")
        self.assertEqual(events,["submitted","burst","refresh"])
        c.async_begin_command_polling.assert_called_once_with("cabin_climate")
        self.assertEqual(e.extra_state_attributes,{"command_pending":True,"reported_state":"Off"})
        c.data["CLIMATE_ON"]=1;e._handle_coordinator_update()
        self.assertFalse(e.extra_state_attributes["command_pending"])
        c.async_end_command_polling.assert_called_once_with("cabin_climate")

    async def test_failed_poll_cannot_confirm_a_cached_seat_value(self):
        c,_=self.coordinator();c.data={"SEAT_HEAT_DRIVER":1}
        e=select.OceanPulseSelect(c,types.SimpleNamespace(key="seat_heat_driver",state_key="SEAT_HEAT_DRIVER",levels={4:"Off",1:"High"},command="seat",data_key="level"))
        await e.async_select_option("High")
        c.last_update_success=False;e._handle_coordinator_update()
        self.assertTrue(e.extra_state_attributes["command_pending"])
        c.async_end_command_polling.assert_not_called()
        c.last_update_success=True;e._handle_coordinator_update()
        self.assertFalse(e.extra_state_attributes["command_pending"])

    async def test_switch_does_not_toggle_when_already_on(self):
        c,events=self.coordinator();c.data={"AC_STATE":"on"}
        e=switch.OceanPulseSwitch(c,types.SimpleNamespace(key="ac",state_key="AC_STATE",command="ac",is_on_fn=lambda value:value=="on"))
        await e.async_turn_on()
        self.assertEqual(events,[])
        c.api.send_command.assert_not_awaited()

    async def test_fan_speed_uses_value_payload(self):
        c,_=self.coordinator()
        e=select.OceanPulseSelect(c,types.SimpleNamespace(key="climate_fan_speed",state_key="FAN_SPEED",levels={0:"Off",1:"1"},command="fan",data_key="value"))
        await e.async_select_option("1")
        c.api.send_command.assert_awaited_once_with("synthetic","fan",{"value":1})

    async def test_number_handles_invalid_values_and_confirms_command(self):
        c,events=self.coordinator()
        e=number.OceanPulseNumber(c,types.SimpleNamespace(key="driver_temp_setpoint",state_key="DRIVER_TEMP",command="temp",native_step=0.5))
        for value in (None,"invalid",[]):
            c.data["DRIVER_TEMP"]=value
            self.assertIsNone(e.native_value)
            self.assertFalse(e.available)
        c.data["DRIVER_TEMP"]="20.0"
        self.assertEqual(e.native_value,20.0)
        await e.async_set_native_value(21.5)
        self.assertEqual(events,["submitted","burst","refresh"])
        c.api.send_command.assert_awaited_once_with("synthetic","temp",{"value":21.5})
        self.assertEqual(e.extra_state_attributes,{"command_pending":True,"reported_state":20.0})
        c.data["DRIVER_TEMP"]=21.5;e._handle_coordinator_update()
        self.assertFalse(e.extra_state_attributes["command_pending"])
        c.async_end_command_polling.assert_called_once_with("driver_temp_setpoint")
