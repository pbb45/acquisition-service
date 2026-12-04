function crearError(code, mensaje) {
    const error = new Error(mensaje);
    error.code = code;
    return error;
}

// Calcula el rango de fechas a pedir y la fecha objetivo de la predicción.
// Antes de las 23:00 se predice hoy; a partir de las 23:00, mañana.
function getTimeRange() {
    const ahora = new Date();

    // Fecha objetivo de la predicción
    const predictionDate = new Date(ahora);
    if (ahora.getHours() >= 23) {
        predictionDate.setDate(predictionDate.getDate() + 1);
    }

    // Día objetivo a las 00:00 (UTC)
    const diaObjetivo = new Date(Date.UTC(
        predictionDate.getFullYear(),
        predictionDate.getMonth(),
        predictionDate.getDate()
    ));

    // Necesitamos los 3 días anteriores al día objetivo
    const inicio = new Date(diaObjetivo);
    inicio.setUTCDate(inicio.getUTCDate() - 3);

    return {
        start: inicio.toISOString(),
        end: diaObjetivo.toISOString(),
        predictionDate
    };
}

// Transforma la respuesta de KUNNA en [{ date, consumption }]
// ordenado del más reciente al más antiguo.
function processMeasurements(data) {

    // Extraer los registros de la respuesta.
    const registros = (data && data.data && data.data.records) || [];

    // Transformar los registros (solo consumo eléctrico).
    const medidas = registros
        .filter(r => r.magnitude === 'electricityfacility')
        .map(r => ({
            date: r.timestamp.slice(0, 10),
            consumption: r.value
        }));

    // Ordenar cronológicamente, del más reciente al más antiguo.
    medidas.sort((a, b) => b.date.localeCompare(a.date));

    // Validar que tenemos los tres días necesarios.
    if (medidas.length < 3) {
        throw crearError('KUNNA_ERROR', 'No hay suficientes datos de KUNNA (se necesitan 3 días)');
    }

    // Devolver las medidas procesadas.
    return medidas.slice(0, 3);
}

// Construye el vector de 7 features en el orden del contrato:
// [consumo_t, consumo_t-1, consumo_t-2, hora, dia_semana, mes, dia_mes]
function buildFeatures(measurements, predictionDate) {

    const consumoT = measurements[0].consumption;
    const consumoT1 = measurements[1].consumption;
    const consumoT2 = measurements[2].consumption;

    const hora = predictionDate.getHours();                    // 0-23
    const diaSemana = (predictionDate.getDay() + 6) % 7;       // lunes = 0 (como Python)
    const mes = predictionDate.getMonth() + 1;                 // 1-12 (como Python)
    const diaMes = predictionDate.getDate();                   // 1-31

    return [consumoT, consumoT1, consumoT2, hora, diaSemana, mes, diaMes];
}

async function getFeatures() {

    const { KUNNA_URL, KUNNA_ALIAS, TOKEN } = process.env;

    if (!KUNNA_URL || !KUNNA_ALIAS || !TOKEN) {
        throw crearError('CONFIG_ERROR', 'Faltan variables de entorno de KUNNA');
    }

    // TODO 1: Obtener los datos desde KUNNA.
    const timeRange = getTimeRange();

    const body = {
        time_range: {
            start: timeRange.start,
            end: timeRange.end
        },
        aggregation: {
            operations: 'sum',
            interval_minutes: 1440,
            group_by: 'device_id'
        },
        filters: [
            { field: 'magnitude', values: ['electricityfacility'] },
            { field: 'device_id', values: [KUNNA_ALIAS] }
        ],
        export_format: 'json'
    };

    const response = await fetch(KUNNA_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-token-open-api': TOKEN
        },
        body: JSON.stringify(body)
    });

    if (!response.ok) {
        throw crearError('KUNNA_ERROR', `KUNNA respondió con estado ${response.status}`);
    }

    const data = await response.json();

    // TODO 2: Procesar los datos recibidos.
    const measurements = processMeasurements(data);

    // TODO 3: Construir el vector de siete features.
    const features = buildFeatures(measurements, timeRange.predictionDate);

    // TODO 4: Devolver el vector.
    return features;
}

module.exports = {
    getFeatures
};
