const mongoose = require('mongoose');

const NUM_FEATURES = 7;

const sampleSchema = new mongoose.Schema({
    // Vector de features (consumo_t, consumo_t-1, consumo_t-2, hora, dia_semana, mes, dia_mes)
    features: {
        type: [Number],
        required: true,
        validate: {
            validator: (v) => v.length === NUM_FEATURES,
            message: `Se esperan ${NUM_FEATURES} features`
        }
    },
    // Número de features de la muestra
    featureCount: {
        type: Number,
        required: true,
        default: NUM_FEATURES
    },
    // Fecha de creación de la muestra
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Sample', sampleSchema, 'prepared_samples');
