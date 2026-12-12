/* Model contract 2.0 window extension. No actuator commands or inferred state. */
export function bindWindowPanes(contract, nodes, rests) {
  const panes = contract.windows?.panes;
  if (!panes) throw Error("Missing window contract");
  return Object.entries(panes).map(([key, pane]) => {
    const slider = nodes.get(pane.node),
      glass = nodes.get(pane.glass_node);
    const rest = rests.get(pane.node)?.p;
    if (
      !slider ||
      !glass ||
      !rest ||
      slider.parent?.name !== pane.parent ||
      !Array.isArray(pane.translation_open) ||
      pane.translation_open.length !== 3 ||
      !pane.translation_open.every(Number.isFinite)
    )
      throw Error("Invalid window binding: " + key);
    const morphs = [];
    glass.traverse((mesh) => {
      const index = mesh.morphTargetDictionary?.[pane.morph_target];
      if (Number.isInteger(index) && mesh.morphTargetInfluences)
        morphs.push({ mesh, index });
    });
    if (!morphs.length) throw Error("Missing window morph: " + key);
    return {
      key,
      slider,
      rest: rest.clone(),
      translation: pane.translation_open,
      morphs,
    };
  });
}

export function applyWindowPane(binding, fraction) {
  // Unknown data retains the last pose; it is never interpreted as closed.
  if (!Number.isFinite(fraction)) return;
  const value = Math.max(0, Math.min(1, fraction));
  const { slider, rest, translation, morphs } = binding;
  slider.position.set(
    rest.x + translation[0] * value,
    rest.y + translation[1] * value,
    rest.z + translation[2] * value,
  );
  for (const { mesh, index } of morphs)
    mesh.morphTargetInfluences[index] = value;
}
