type Both = [string, string]

/*
 * How each material is told by its face and its edge, and what people take it for. Where it was checked:
 * - plywood, OSB, particle board, MDF and solid wood: https://wood.id/encyclopedia/oriented-strand-board-osb/identification-guide
 *   and https://wood.id/encyclopedia/particle-board/identification-guide
 * - the grain of solid wood goes over the edge: https://www.veneering.net/veneer-or-solid-wood
 * - the edges and the weight of acrylic and glass: https://www.acrylite.co/resources/knowledge-base/article/acrylic-sheet-vs-glass?category=product-properties
 * - the greenish edge of glass: https://www.vitroglazings.com/media/rnff0xlj/tds_clear.pdf
 * - foamed PVC and foam board: https://www.sfsignsupply.com/blogs/news/pvc-foam-board-vs-foam-core-board-which-one-for-your-sign
 * - aluminium and a magnet: https://www.sasaaluminum.com/news/how-to-tell-the-difference-between-aluminum-and-steel
 *   and galvanized steel: https://www.gsa.gov/real-estate/historic-preservation/historic-preservation-policy-tools/preservation-tools-resources/technical-procedures/galvanized-iron-and-steel-characteristics-uses-and-problems
 * - gray cardboard: https://www.boxsense.co/blog/rigid-greyboard-guide
 * - the veins of marble go on along the edge: https://www.marmidicarrara.com/en/guides/real-or-fake-marble-how-to-tell
 * - marble and granite: https://stonereference.com/comparisons/granite-vs-marble
 * - ceramic and porcelain tile: https://tcnatile.com/resource-center/faq/porcelain-vs-non-porcelain
 * - fiber cement and drywall: https://www.wall-ceiling-factory.com/blog/gypsum-board-vs-cement-board
 * - denim, its diagonal and its white back: https://www.textileschool.com/298/denim-fabrics and https://en.wikipedia.org/wiki/Denim
 * - denim frays: https://sewingsociety.com/tips-for-sewing-denim
 * - leather and faux leather, by the pattern, the edge and the back: https://cuir-et-couture.fr/en/leather/leather-or-faux-leather
 *   and https://ashfordedit.co.uk/how-to-tell-if-leather-is-real
 * - the mesh between the two layers of vinyl tarpaulin: https://www.derflex.com/what-is-pvc-tarpaulin-composition-manufacturing-benefits.html
 * - cotton canvas and vinyl: https://www.cottoncanvas.com/canvas-tarp-vs-poly-tarp-vs-vinyl
 */
export const TELL: Record<string, { face: Both; edge: Both; other: Both }> = {
  mdf: {
    face: ['Lisa y pareja. No tiene vetas.', 'Smooth and even. It has no grain.'],
    edge: ['Es parejo como la cara. No tiene capas ni virutas.', 'As even as the face. It has no layers and no chips.'],
    other: ['El fenólico tiene vetas en la cara y capas en el borde.', 'Plywood has grain on the face and layers on the edge.'],
  },
  eucalyptus: {
    face: ['Tiene vetas de madera. Ninguna tabla es igual a otra.', 'It has wood grain. No two boards are the same.'],
    edge: ['La veta sigue de la cara al borde porque es madera maciza.', 'The grain goes on from the face to the edge because it is solid wood.'],
    other: ['El fenólico muestra capas pegadas en el borde.', 'Plywood shows glued layers on the edge.'],
  },
  plywood: {
    face: ['Muestra la veta de una lámina fina de madera.', 'It shows the grain of a thin layer of wood.'],
    edge: ['Se ven las capas, una sobre otra.', 'You can see the layers, one on top of another.'],
    other: ['El OSB muestra virutas en la cara. La madera maciza no tiene capas.', 'OSB shows strands on the face. Solid wood has no layers.'],
  },
  melamine: {
    face: ['Blanca, lisa y sin vetas. Es una capa fina sobre un tablero de madera.', 'White, smooth and with no grain. It is a thin layer on a wood board.'],
    edge: ['Sin tapar muestra virutas de madera prensadas.', 'When it is bare it shows pressed wood chips.'],
    other: ['El MDF pintado de blanco no muestra virutas en el borde.', 'MDF painted white shows no chips on the edge.'],
  },
  osb: {
    face: ['Se ven virutas largas de madera, cruzadas y pegadas.', 'You can see long wood strands, crossed and glued.'],
    edge: ['Es áspero y muestra las virutas en capas.', 'It is rough and shows the strands in layers.'],
    other: ['El aglomerado tiene pedacitos mucho más chicos, casi como aserrín.', 'Particle board has much smaller bits, almost like sawdust.'],
  },
  acrylic: {
    face: ['Lisa y brillante. Se raya más fácil que el vidrio.', 'Smooth and shiny. It scratches more easily than glass.'],
    edge: ['Si es transparente no se ve verde. Si es de color muestra ese mismo color.', 'When it is clear it does not look green. When it has a color it shows that same color.'],
    other: ['El vidrio pesa casi el doble y tiene el borde verdoso.', 'Glass weighs almost twice as much and has a greenish edge.'],
  },
  pvc: {
    face: ['Mate, pareja y muy liviana.', 'Matte, even and very light.'],
    edge: ['Es plástico de lado a lado, con burbujas muy chiquitas.', 'It is plastic all the way through, with tiny bubbles.'],
    other: ['El cartón pluma tiene papel en las dos caras y espuma adentro.', 'Foam board has paper on both faces and foam inside.'],
  },
  glass: {
    face: ['Lisa, dura y fría. Se puede ver a través.', 'Smooth, hard and cold. You can see through it.'],
    edge: ['Se ve verdoso aunque la cara sea transparente.', 'It looks greenish even when the face is clear.'],
    other: ['El acrílico pesa casi la mitad y no se siente tan frío.', 'Acrylic weighs about half as much and does not feel as cold.'],
  },
  aluminium: {
    face: ['De color gris metálico, con líneas muy finas.', 'Metallic gray, with very fine lines.'],
    edge: ['Es una línea fina del mismo metal.', 'It is a thin line of the same metal.'],
    other: ['La chapa galvanizada atrae un imán. El aluminio no.', 'Galvanized steel attracts a magnet. Aluminium does not.'],
  },
  greyboard: {
    face: ['Gris y mate. Es papel reciclado y prensado.', 'Gray and matte. It is recycled and pressed paper.'],
    edge: ['Es macizo y gris de lado a lado.', 'It is solid and gray all the way through.'],
    other: ['El cartón corrugado tiene ondas adentro.', 'Corrugated cardboard has waves inside.'],
  },
  marble: {
    face: ['Tiene vetas que no se repiten.', 'It has veins that never repeat.'],
    edge: ['Las vetas de la cara siguen por el borde.', 'The veins of the face go on along the edge.'],
    other: ['El granito tiene granos en vez de vetas y es más duro.', 'Granite has grains instead of veins and is harder.'],
  },
  granite: {
    face: ['Tiene granos de varios colores bien juntos.', 'It has grains of several colors packed together.'],
    edge: ['Se ven los mismos granos que en la cara.', 'You can see the same grains as on the face.'],
    other: ['El mármol tiene vetas en vez de granos y se raya más fácil.', 'Marble has veins instead of grains and scratches more easily.'],
  },
  ceramic: {
    face: ['Tiene una capa de esmalte que le da el color.', 'It has a layer of glaze that gives it its color.'],
    edge: ['Muestra la arcilla, que suele ser de otro color.', 'It shows the clay, which is usually another color.'],
    other: ['El porcelanato absorbe menos agua. A veces es del mismo color por dentro.', 'Porcelain tile takes in less water. Sometimes it is the same color inside.'],
  },
  fibercement: {
    face: ['Gris, mate y un poco áspera.', 'Gray, matte and a little rough.'],
    edge: ['Es gris y duro de lado a lado.', 'It is gray and hard all the way through.'],
    other: ['La placa de yeso es más liviana y tiene papel en las dos caras.', 'Drywall is lighter and has paper on both faces.'],
  },
  denim: {
    face: ['Tiene líneas finas en diagonal. El revés es más claro.', 'It has fine diagonal lines. The back is lighter.'],
    edge: ['Se deshilacha y muestra hilos blancos.', 'It frays and shows white threads.'],
    other: ['La lona de algodón no tiene líneas en diagonal.', 'Cotton canvas has no diagonal lines.'],
  },
  fauxleather: {
    face: ['Tiene un dibujo parejo que se repite.', 'It has an even pattern that repeats.'],
    edge: ['Se ve una tela debajo de una capa de plástico.', 'You can see fabric under a layer of plastic.'],
    other: ['El cuero muestra fibras en el borde y su revés parece gamuza.', 'Leather shows fibers at the edge and its back looks like suede.'],
  },
  tarp: {
    face: ['Es plástico liso de un solo color.', 'It is smooth plastic of one color.'],
    edge: ['Se ve una malla de hilos entre dos capas de plástico.', 'You can see a mesh of threads between two layers of plastic.'],
    other: ['La lona de algodón es una tela y deja pasar el aire.', 'Cotton canvas is a cloth and lets air through.'],
  },
  leather: {
    face: ['Tiene poros y marcas que nunca se repiten igual.', 'It has pores and marks that never repeat exactly.'],
    edge: ['Muestra fibras de lado a lado.', 'It shows fibers all the way through.'],
    other: ['La cuerina muestra una tela en el borde y su dibujo se repite.', 'Faux leather shows fabric at the edge and its pattern repeats.'],
  },
}
