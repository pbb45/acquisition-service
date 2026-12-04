require("dotenv").config();

const mongoose = require('mongoose');
const app = require('./src/app');

const PORT = process.env.PORT || 3001;
const MONGO_URI = process.env.MONGO_URI;

async function iniciar() {
    // Conectar con MongoDB antes de aceptar peticiones
    await mongoose.connect(MONGO_URI);
    console.log('MongoDB conectado');

    app.listen(PORT, () => {
        console.log(`Servidor en http://localhost:${PORT}`);
    });
}

iniciar().catch(error => {
    console.error('Error al iniciar el servidor:', error);
    process.exit(1);
});
