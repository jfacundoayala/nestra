type Both = readonly [string, string]

/** The words of the page, [Spanish, English]. The full list, with the names in the code, is docs/glossary.md. */
export const WORDS: readonly { title: Both; words: readonly { word: Both; means: Both }[] }[] = [
  {
    title: ['La compra', 'The order'],
    words: [
      { word: ['Compra en grupo', 'Group order'], means: ['La abre un comercio y se suman varias personas. Cada placa cuesta menos a medida que se venden más.', 'A shop opens it and several people join. Each sheet costs less as more are sold.'] },
      { word: ['Mi compra', 'My order'], means: ['Tu parte de la compra en grupo desde el depósito hasta el retiro.', 'Your part of the group order from the deposit to the pickup.'] },
      { word: ['Cerrar la compra', 'Close the group order'], means: ['Fijar el precio final. Todos recuperan su dinero si no se llegó al mínimo.', 'Fix the final price. Everyone gets their money back if the group order did not reach the minimum.'] },
      { word: ['Árbitro', 'Arbiter'], means: ['Quien decide cuando avisás un problema. Solo puede pagar al comercio y al taller o devolverte el dinero.', 'Who decides when you report a problem. All they can do is either pay the shop and the workshop or give you your money back.'] },
    ],
  },
  {
    title: ['El material', 'The material'],
    words: [
      { word: ['Placa compartida', 'Shared sheet'], means: ['Una placa de madera, cartón u otro material que se reparten de 2 a 6 personas.', 'One sheet of wood, cardboard or another material that 2 to 6 people divide.'] },
      { word: ['Lugar', 'Spot'], means: ['Tu parte de una placa compartida. Está libre hasta que alguien deposita.', 'Your part of a shared sheet. It is open until someone makes the deposit.'] },
      { word: ['Pieza', 'Piece'], means: ['El rectángulo de material que te llevás ya cortado.', 'The rectangle of material you take home already cut.'] },
      { word: ['Sobrante', 'Leftover piece'], means: ['Material que quedó de otro trabajo y todavía sirve.', 'Material left over from another job that is still useful.'] },
      { word: ['Comercio y taller', 'Shop and workshop'], means: ['El comercio vende la placa. El taller la corta.', 'The shop sells the sheet. The workshop cuts it.'] },
    ],
  },
  {
    title: ['El dinero', 'The money'],
    words: [
      { word: ['Depósito', 'Deposit'], means: ['Lo que ponés al sumarte. Es lo máximo que podés pagar.', 'What you put in when you join. It is the most you can pay.'] },
      { word: ['Precio final', 'Final price'], means: ['Lo que pagás en total cuando la compra cierra. Lo que sobra del depósito vuelve a vos.', 'What you pay in total once the group order closes. The rest of your deposit comes back to you.'] },
      { word: ['Servicio', 'Service fee'], means: ['NESTRA gana 4 % de quien compra y 4 % de quien vende o corta. Lo gana solo si la compra se concreta.', 'NESTRA earns 4% from the buyer and 4% from whoever sells or cuts. It earns this only when an order is paid.'] },
      { word: ['USDC', 'USDC'], means: ['Un dólar digital. Aquí es de prueba y no tiene valor.', 'A digital dollar. Here it is a test version with no value.'] },
    ],
  },
  {
    title: ['Lo que hay detrás', 'Behind the page'],
    words: [
      { word: ['Stellar', 'Stellar'], means: ['La red pública donde queda anotado cada paso. Hoy usamos su red de prueba.', 'The public network where each step is recorded. Today we use its test network.'] },
      { word: ['Programa en Stellar', 'Program on Stellar'], means: ['Las reglas que guardan el dinero. Nadie puede cambiarlas y eso incluye a NESTRA.', 'The rules that hold the money. Nobody can change them and that includes NESTRA.'] },
      { word: ['Cuenta de NESTRA', 'NESTRA account'], means: ['La que abrís con tu huella o tu cara y sin contraseña.', 'The one you open with your fingerprint or face and no password.'] },
      { word: ['Agente de IA', 'AI agent'], means: ['Un programa que ya usás y que puede tomar un lugar por vos dentro del tope que vos le des.', 'A program you already use that can take a spot for you within the limit you give it.'] },
      { word: ['Simulación', 'Simulation'], means: ['Algo que pasa solo en tu navegador. No usa Stellar ni dinero.', 'Something that happens only in your browser. It uses no Stellar and no money.'] },
    ],
  },
]
