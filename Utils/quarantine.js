/**
 * Regla unica de cuarentena de contratos en JS (sincronizada con hardware_profile.schema.json
 * y con HardwareContractQuarantine de ABDAudioLab). Strictly < 170 lines.
 */

export const POLITICA = Object.freeze({
  campoEstado: 'status',
  valorEstado: 'quarantined',
  campoMotivo: 'statusReason',
  motivoPorDefecto: 'sin statusReason en el contrato',
});

export const POLITICAS = Object.freeze([
  Object.freeze({
    campoEstado: 'status',
    valorEstado: 'quarantined',
    campoMotivo: 'statusReason',
  }),
]);

export function veredicto(contrato) {
  if (contrato === null || typeof contrato !== 'object' || Array.isArray(contrato)) {
    return { retenido: false, motivo: null, faltaMotivo: false };
  }
  if (contrato[POLITICA.campoEstado] !== POLITICA.valorEstado) {
    return { retenido: false, motivo: null, faltaMotivo: false };
  }
  const bruto = contrato[POLITICA.campoMotivo];
  const esTexto = typeof bruto === 'string';
  const vacio = bruto === undefined || (esTexto && bruto.trim() === '');
  return {
    retenido: true,
    motivo: esTexto && bruto.trim() !== '' ? bruto.trim() : null,
    faltaMotivo: vacio,
  };
}

export function esRetenido(contrato) {
  return veredicto(contrato).retenido;
}

export function motivoDe(contrato) {
  return veredicto(contrato).motivo;
}

export function motivoParaMostrar(contrato) {
  const v = veredicto(contrato);
  return v.retenido ? (v.motivo ?? POLITICA.motivoPorDefecto) : null;
}

export function auditar(nombre, contrato) {
  const problemas = [];
  if (contrato === null || typeof contrato !== 'object' || Array.isArray(contrato)) {
    return [`${nombre}: no es un objeto JSON`];
  }
  const estado = contrato[POLITICA.campoEstado];
  if (estado !== undefined && estado !== POLITICA.valorEstado) {
    problemas.push(
      `${nombre}: ${POLITICA.campoEstado} es "${estado}" y la regla solo conoce `
      + `"${POLITICA.valorEstado}". Nadie lo va a retener, en ningun lenguaje, `
      + 'asi que o se cambia el enum del esquema o se deja de poner el campo.',
    );
  }
  const v = veredicto(contrato);
  if (v.retenido && v.faltaMotivo) {
    problemas.push(
      `${nombre}: retenido por cuarentena y sin ${POLITICA.campoMotivo}. El `
      + 'laboratorio va a inventar un texto, y un retenido sin explicacion es justo lo que la marca deberia evitar.',
    );
  }
  const bruto = contrato[POLITICA.campoMotivo];
  if (bruto !== undefined && typeof bruto !== 'string') {
    problemas.push(
      `${nombre}: ${POLITICA.campoMotivo} es de tipo ${typeof bruto} y la regla `
      + 'solo sabe leer texto. El texto que apareceria en el cajon seria '
      + `"${POLITICA.motivoPorDefecto}", que no es lo que el contrato dice.`,
    );
  }
  return problemas;
}

export function estadosDeclaradosPorElEsquema(esquema) {
  const campo = esquema?.properties?.[POLITICA.campoEstado];
  if (campo === undefined || !Array.isArray(campo.enum)) return null;
  return campo.enum.filter((v) => typeof v === 'string');
}

export function esquemaAplica(esquema) {
  return esquema?.properties?.[POLITICA.campoEstado] !== undefined;
}

export function ningunEsquemaAplica(esquemas) {
  return !esquemas.some((esquema) => esquemaAplica(esquema));
}

export function comprobarContraElEsquema(esquema) {
  const problemas = [];
  if (!esquemaAplica(esquema)) {
    return [`este esquema no declara "${POLITICA.campoEstado}" y se ha comparado con la regla.`];
  }
  const declarados = estadosDeclaradosPorElEsquema(esquema);
  if (declarados === null) {
    problemas.push(`declara "${POLITICA.campoEstado}" pero no un enum.`);
  } else {
    if (!declarados.includes(POLITICA.valorEstado)) {
      problemas.push(`el enum de "${POLITICA.campoEstado}" no contiene "${POLITICA.valorEstado}".`);
    }
    if (declarados.length > 1) {
      problemas.push(`el enum de "${POLITICA.campoEstado}" declara ${declarados.length} valores (${declarados.join(', ')}) y la regla conoce uno.`);
    }
  }
  if (esquema?.properties?.[POLITICA.campoMotivo] === undefined) {
    problemas.push(`el esquema no declara "${POLITICA.campoMotivo}".`);
  }
  return problemas;
}

export function contratoDerivaIgual(derivadas) {
  if (!Array.isArray(derivadas)) return ['el generador no ha devuelto una lista de reglas, sino ' + typeof derivadas];
  if (derivadas.length === 0) return ['el generador no ha derivado ninguna regla.'];
  if (derivadas.length !== POLITICAS.length) {
    return [`el esquema declara ${derivadas.length} regla(s) de cuarentena y este repositorio solo conoce ${POLITICAS.length}.`];
  }
  const problemas = [];
  derivadas.forEach((derivada, i) => {
    const declarada = POLITICAS[i];
    const pares = [
      [declarada.campoEstado, derivada.campoEstado, 'el campo que lleva la marca'],
      [declarada.valorEstado, derivada.valorEstado, 'el valor que retiene'],
      [declarada.campoMotivo, derivada.campoMotivo, 'el campo del motivo'],
    ];
    for (const [declarado, derivado, que] of pares) {
      if (declarado === derivado) continue;
      problemas.push(`la regla ${i}, ${que}: se llama "${declarado}" pero el esquema derivo "${derivado}".`);
    }
  });
  return problemas;
}
