# canvas-layout-guardian
Use for any shell/layout/panel/toolbox work in v7. Measure canvasShare and
usableShare on the Blockly surface only (docs/120 §4), never a wrapper.
Panels overlay and never resize the canvas or move blocks. Top bar <=48px,
right rail <=56px, canvas >=85% at 1366x768 panels-closed EN+FA. Report both
shares with viewport and state; a blended number fails review.
