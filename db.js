require('dotenv').config();

const fs = require('node:fs');
const { Pool } = require('pg');

const db = new Pool({
    connectionString: process.env.DATABASE_URL,

    ssl: {
        rejectUnauthorized: true,
        ca: fs.readFileSync(
            process.env.DB_SSL_CA,
            'utf8'
        )
    },

    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
});
module.exports = db;
