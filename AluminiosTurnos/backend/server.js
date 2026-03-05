const express = require('express');
const sql = require('mssql');
const cors = require('cors');
const bodyParser = require('body-parser');
const cron = require('node-cron');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'aluminios_turnos_secret_2024';

// ============================================
// MIDDLEWARES DE AUTENTICACIÓN Y ROL
// ============================================

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) {
        return res.status(401).json({ success: false, message: 'Token de autenticación requerido' });
    }
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ success: false, message: 'Token inválido o expirado. Por favor, vuelva a iniciar sesión.' });
        }
        req.user = user;
        next();
    });
};

const requireAdmin = (req, res, next) => {
    if (!req.user || req.user.rol !== 'admin') {
        return res.status(403).json({ success: false, message: 'Acceso denegado: se requiere rol de administrador' });
    }
    next();
};

const app = express();
const PORT = process.env.PORT || 3001;

// Evitar que errores no capturados detengan el proceso
process.on('uncaughtException', (err) => {
    console.error('[UNCAUGHT EXCEPTION]', err.message);
    console.error(err.stack);
});
process.on('unhandledRejection', (reason) => {
    console.error('[UNHANDLED REJECTION]', reason);
});

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

const sqlConfig = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    server: process.env.DB_SERVER,
    port: parseInt(process.env.DB_PORT) || 1433,
    pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
    },
    options: {
        encrypt: true,
        trustServerCertificate: true,
        enableArithAbort: true,
        connectTimeout: 30000,
        requestTimeout: 30000
    }
};

let pool;

async function connectDB() {
    try {
        pool = await sql.connect(sqlConfig);
        console.log(' Conectado a SQL Server');
        console.log(' Servidor:', sqlConfig.server);
        console.log(' Base de datos:', sqlConfig.database);

        // Crear tabla frases_display si no existe
        try {
            await pool.request().query(`
                IF OBJECT_ID('dbo.frases_display', 'U') IS NULL
                CREATE TABLE dbo.frases_display (
                    id         INT IDENTITY(1,1) PRIMARY KEY,
                    texto      NVARCHAR(500) NOT NULL,
                    activa     BIT NOT NULL DEFAULT 0,
                    creado_en  DATETIME NOT NULL DEFAULT GETDATE(),
                    activado_en DATETIME NULL
                )
            `);
            console.log(' Tabla frases_display lista');
        } catch(initErr) {
            console.error(' Aviso tabla frases_display:', initErr.message);
        }
    } catch (err) {
        console.error(' Error conectando a SQL Server:');
        console.error('Mensaje:', err.message);
        console.error('Servidor intentado:', sqlConfig.server);
        // No hacer process.exit - el servidor seguira intentando
        throw err;
    }
}

// ============================================
// ENDPOINTS DE AUTENTICACIÓN
// ============================================

app.post('/api/auth/login', async (req, res) => {
    try {
        const { usuario, password } = req.body;

        if (!usuario || !password) {
            return res.status(400).json({
                success: false,
                message: 'Usuario y contraseña requeridos'
            });
        }

        const request = pool.request();
        request.input('usuario', sql.VarChar(50), usuario);
        request.input('password', sql.VarChar(100), password);

        const result = await request.execute('sp_autenticar_vendedor');
        
        if (result.recordset.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Usuario o contraseña incorrectos'
            });
        }

        const vendedor = result.recordset[0];
        
        if (vendedor.password_hash !== password) {
            return res.status(401).json({
                success: false,
                message: 'Usuario o contraseña incorrectos'
            });
        }

        await pool.request()
            .input('accion', sql.VarChar(50), 'LOGIN_VENDEDOR')
            .input('vendedor', sql.VarChar(100), vendedor.nombre)
            .input('tipo_cliente', sql.VarChar(20), null)
            .input('numero', sql.Int, null)
            .input('prefijo', sql.Char(1), null)
            .input('tiempo_espera_minutos', sql.Int, null)
            .input('timestamp_iso', sql.VarChar(50), new Date().toISOString())
            .execute('sp_registrar_turno');

        const token = jwt.sign(
            {
                id: vendedor.id,
                usuario: vendedor.usuario,
                nombre: vendedor.nombre,
                rol: vendedor.rol || 'vendedor'
            },
            JWT_SECRET,
            { expiresIn: '8h' }
        );

        res.json({
            success: true,
            message: 'Login exitoso',
            token,
            vendedor: {
                id: vendedor.id,
                nombre: vendedor.nombre,
                usuario: vendedor.usuario,
                email: vendedor.email,
                rol: vendedor.rol || 'vendedor'
            }
        });

    } catch (err) {
        console.error('Error en /api/auth/login:', err.message);
        res.status(500).json({
            success: false,
            message: 'Error en el servidor',
            error: err.message
        });
    }
});

app.get('/api/auth/vendedores', async (req, res) => {
    try {
        const request = pool.request();
        const result = await request.execute('sp_listar_vendedores');
        
        res.json({
            success: true,
            vendedores: result.recordset
        });

    } catch (err) {
        console.error('Error en /api/auth/vendedores:', err.message);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

app.post('/api/auth/cambiar-password', async (req, res) => {
    try {
        const { usuario, password_actual, password_nueva } = req.body;

        const request = pool.request();
        request.input('usuario', sql.VarChar(50), usuario);
        request.input('password_actual', sql.VarChar(100), password_actual);
        request.input('password_nueva', sql.VarChar(100), password_nueva);

        const result = await request.execute('sp_cambiar_password');
        
        const response = result.recordset[0];
        
        if (response.status === 'OK') {
            res.json({
                success: true,
                message: response.message
            });
        } else {
            res.status(400).json({
                success: false,
                message: response.message
            });
        }

    } catch (err) {
        console.error('Error en /api/auth/cambiar-password:', err.message);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

// ============================================
// NUEVO ENDPOINT: CREAR VENDEDOR
// ============================================

app.post('/api/auth/crear-vendedor', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { nombre, usuario, password, email, rol } = req.body;

        if (!nombre || !usuario || !password) {
            return res.status(400).json({
                success: false,
                message: 'Nombre, usuario y contraseña son requeridos'
            });
        }

        const request = pool.request();
        request.input('nombre', sql.VarChar(100), nombre);
        request.input('usuario', sql.VarChar(50), usuario);
        request.input('password', sql.VarChar(100), password);
        request.input('email', sql.VarChar(100), email || null);
        request.input('rol', sql.VarChar(20), rol || 'vendedor');

        const result = await request.execute('sp_crear_vendedor');
        const response = result.recordset[0];

        if (response.status === 'OK') {
            console.log('✔ Vendedor creado:', usuario);
            res.json({
                success: true,
                message: response.message,
                id: response.id,
                usuario: response.usuario
            });
        } else {
            res.status(400).json({
                success: false,
                message: response.message
            });
        }

    } catch (err) {
        console.error('Error en /api/auth/crear-vendedor:', err.message);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

// ============================================
// ENDPOINTS DEL SISTEMA DE COLAS
// ============================================

app.post('/api/queue/sacar-turno', async (req, res) => {
    try {
        const { tipo_cliente } = req.body;

        const request = pool.request();
        request.input('tipo_cliente', sql.VarChar(20), tipo_cliente);

        const result = await request.execute('sp_sacar_turno');
        const turno = result.recordset[0];
        
        if (turno.status === 'OK') {
            await pool.request()
                .input('accion', sql.VarChar(50), 'SACAR_TURNO')
                .input('tipo_cliente', sql.VarChar(20), tipo_cliente)
                .input('numero', sql.Int, turno.numero)
                .input('prefijo', sql.Char(1), turno.prefijo)
                .input('vendedor', sql.VarChar(100), null)
                .input('tiempo_espera_minutos', sql.Int, null)
                .input('timestamp_iso', sql.VarChar(50), new Date().toISOString())
                .execute('sp_registrar_turno');
            
            console.log(' Turno generado:', turno.prefijo + '-' + turno.numero);
            
            res.json({
                success: true,
                turno: turno
            });
        } else {
            res.status(500).json({
                success: false,
                message: turno.message
            });
        }

    } catch (err) {
        console.error(' Error en /api/queue/sacar-turno:', err.message);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

app.get('/api/queue/estado', async (req, res) => {
    try {
        const result = await pool.request().execute('sp_obtener_estado_completo');
        
        const numeroActual = result.recordsets[0][0] || {};
        const colaConCuenta = result.recordsets[1] || [];
        const colaSinCuenta = result.recordsets[2] || [];
        const ultimosLlamados = result.recordsets[3] || [];
        
        res.json({
            success: true,
            numeroActual: numeroActual,
            colaConCuenta: colaConCuenta,
            colaSinCuenta: colaSinCuenta,
            ultimosLlamados: ultimosLlamados
        });

    } catch (err) {
        console.error(' Error en /api/queue/estado:', err.message);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

app.post('/api/queue/llamar-siguiente', async (req, res) => {
    try {
        const { tipo_cliente, vendedor } = req.body;

        const request = pool.request();
        request.input('tipo_cliente', sql.VarChar(20), tipo_cliente);
        request.input('vendedor', sql.VarChar(100), vendedor);

        const result = await request.execute('sp_llamar_siguiente');
        const response = result.recordset[0];
        
        if (response.status === 'OK') {
            await pool.request()
                .input('accion', sql.VarChar(50), 'LLAMAR_TURNO')
                .input('tipo_cliente', sql.VarChar(20), tipo_cliente)
                .input('numero', sql.Int, response.numero)
                .input('prefijo', sql.Char(1), response.prefijo)
                .input('vendedor', sql.VarChar(100), vendedor)
                .input('tiempo_espera_minutos', sql.Int, null)
                .input('timestamp_iso', sql.VarChar(50), new Date().toISOString())
                .execute('sp_registrar_turno');
            
            console.log(' Turno llamado:', response.prefijo + '-' + response.numero, 'por', vendedor);
            
            res.json({
                success: true,
                turno: response
            });
        } else {
            res.status(400).json({
                success: false,
                message: response.message
            });
        }

    } catch (err) {
        console.error(' Error en /api/queue/llamar-siguiente:', err.message);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

app.post('/api/queue/posponer', async (req, res) => {
    try {
        const { vendedor } = req.body;

        const result = await pool.request().execute('sp_posponer_turno');
        const response = result.recordset[0];
        
        if (response.status === 'OK') {
            await pool.request()
                .input('accion', sql.VarChar(50), 'POSPONER_TURNO')
                .input('tipo_cliente', sql.VarChar(20), null)
                .input('numero', sql.Int, null)
                .input('prefijo', sql.Char(1), null)
                .input('vendedor', sql.VarChar(100), vendedor)
                .input('tiempo_espera_minutos', sql.Int, null)
                .input('timestamp_iso', sql.VarChar(50), new Date().toISOString())
                .execute('sp_registrar_turno');
            
            console.log(' Turno pospuesto por', vendedor);
            
            res.json({
                success: true,
                message: response.message
            });
        } else {
            res.status(400).json({
                success: false,
                message: response.message
            });
        }

    } catch (err) {
        console.error(' Error en /api/queue/posponer:', err.message);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

app.post('/api/queue/finalizar', async (req, res) => {
    try {
        const { vendedor } = req.body;

        const result = await pool.request().execute('sp_finalizar_turno');
        const response = result.recordset[0];
        
        if (response.status === 'OK') {
            console.log(' Turno finalizado por', vendedor);
            
            res.json({
                success: true,
                message: response.message
            });
        } else {
            res.status(400).json({
                success: false,
                message: response.message
            });
        }

    } catch (err) {
        console.error(' Error en /api/queue/finalizar:', err.message);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

app.post('/api/queue-system', async (req, res) => {
    try {
        const {
            action,
            timestamp,
            tipo_cliente,
            numero,
            prefijo,
            vendedor,
            tiempo_espera_minutos
        } = req.body;

        const request = pool.request();
        
        request.input('accion', sql.VarChar(50), action);
        request.input('tipo_cliente', sql.VarChar(20), tipo_cliente || null);
        request.input('numero', sql.Int, numero || null);
        request.input('prefijo', sql.Char(1), prefijo || null);
        request.input('vendedor', sql.VarChar(100), vendedor || null);
        request.input('tiempo_espera_minutos', sql.Int, tiempo_espera_minutos || null);
        request.input('timestamp_iso', sql.VarChar(50), timestamp || null);

        const result = await request.execute('sp_registrar_turno');
        
        res.json({
            success: true,
            message: 'Acción registrada exitosamente',
            data: result.recordset[0]
        });

    } catch (err) {
        console.error(' Error en /api/queue-system:', err.message);
        res.status(500).json({
            success: false,
            message: 'Error al registrar la acción',
            error: err.message
        });
    }
});

// ============================================
// ENDPOINTS DE ESTADÍSTICAS Y REPORTES
// ============================================

app.get('/api/estadisticas/hoy', async (req, res) => {
    try {
        const request = pool.request();
        const result = await request.execute('sp_obtener_estadisticas_hoy');
        res.json({ success: true, data: result.recordset });
    } catch (err) {
        console.error('Error:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/turnos/periodo', async (req, res) => {
    try {
        const { fecha_inicio, fecha_fin } = req.query;
        if (!fecha_inicio || !fecha_fin) {
            return res.status(400).json({
                success: false,
                message: 'Se requieren fecha_inicio y fecha_fin'
            });
        }
        const request = pool.request();
        request.input('fecha_inicio', sql.DateTime2, new Date(fecha_inicio));
        request.input('fecha_fin', sql.DateTime2, new Date(fecha_fin));
        const result = await request.execute('sp_obtener_turnos_por_periodo');
        res.json({ success: true, data: result.recordset });
    } catch (err) {
        console.error('Error:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/vendedores/rendimiento', async (req, res) => {
    try {
        const result = await pool.request()
            .query('SELECT * FROM rendimiento_vendedores ORDER BY turnos_atendidos DESC');
        res.json({ success: true, data: result.recordset });
    } catch (err) {
        console.error('Error:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/vendedores', async (req, res) => {
    try {
        const result = await pool.request()
            .query('SELECT * FROM vendedores WHERE activo = 1 ORDER BY nombre');
        res.json({ success: true, data: result.recordset });
    } catch (err) {
        console.error('Error:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/sesiones/activas', async (req, res) => {
    try {
        const result = await pool.request()
            .query(`
                SELECT 
                    id,
                    vendedor,
                    fecha_login,
                    DATEDIFF(MINUTE, fecha_login, GETDATE()) as minutos_activo
                FROM sesiones_vendedor 
                WHERE fecha_logout IS NULL
                ORDER BY fecha_login DESC
            `);
        res.json({ success: true, data: result.recordset });
    } catch (err) {
        console.error('Error:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

app.get('/api/logs', async (req, res) => {
    try {
        const { page = 1, limit = 50 } = req.query;
        const offset = (page - 1) * limit;

        const result = await pool.request()
            .input('limit', sql.Int, parseInt(limit))
            .input('offset', sql.Int, parseInt(offset))
            .query(`
                SELECT 
                    id,
                    fecha_hora,
                    accion,
                    tipo_cliente,
                    CONCAT(prefijo, '-', numero) as turno,
                    vendedor,
                    tiempo_espera_minutos
                FROM turnos_log
                ORDER BY fecha_hora DESC
                OFFSET @offset ROWS
                FETCH NEXT @limit ROWS ONLY
            `);
        
        res.json({
            success: true,
            data: result.recordset,
            page: parseInt(page),
            limit: parseInt(limit)
        });

    } catch (err) {
        console.error('Error:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});


// ============================================
// ENDPOINT MOSTRADOR - ESTADO DE PEDIDOS
// ============================================

app.get('/api/pedidos/mostrador', async (req, res) => {
    try {
        const result = await pool.request()
            .query('SELECT numerador_VD, Cliente, nro_pedido, Estado FROM Aluminios.dbo.v_estadoPedido_Mostrador ORDER BY nro_pedido DESC');
        res.json({ success: true, pedidos: result.recordset });
    } catch (err) {
        console.error('Error /api/pedidos/mostrador:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});


app.get("/api/historial/dia", async (req, res) => {
    try {
        const pV = await pool.request().query("SELECT vendedor, COUNT(*) AS t, AVG(CAST(ISNULL(tiempo_espera_minutos,0) AS FLOAT)) AS p, MIN(fecha_hora) AS f1, MAX(fecha_hora) AS fn FROM turnos_log WHERE accion='LLAMAR_TURNO' AND CAST(fecha_hora AS DATE)=CAST(GETDATE() AS DATE) AND vendedor IS NOT NULL GROUP BY vendedor ORDER BY t DESC");
        const hP = await pool.request().query("SELECT TOP 1 DATEPART(HOUR,fecha_hora) AS hora_pico, COUNT(*) AS cantidad FROM turnos_log WHERE accion='LLAMAR_TURNO' AND CAST(fecha_hora AS DATE)=CAST(GETDATE() AS DATE) GROUP BY DATEPART(HOUR,fecha_hora) ORDER BY COUNT(*) DESC");
        const tot = await pool.request().query("SELECT COUNT(*) AS total, SUM(CASE WHEN tipo_cliente='CON_CUENTA' THEN 1 ELSE 0 END) AS con_cuenta, SUM(CASE WHEN tipo_cliente='SIN_CUENTA' THEN 1 ELSE 0 END) AS sin_cuenta FROM turnos_log WHERE accion='SACAR_TURNO' AND CAST(fecha_hora AS DATE)=CAST(GETDATE() AS DATE)");
        res.json({ success:true, vendedores:pV.recordset, horaPico:hP.recordset[0]||null, totales:tot.recordset[0]||{} });
    } catch(err) { console.error("Error historial:",err.message); res.status(500).json({success:false,error:err.message}); }
});

// ============================================
// FRASES DISPLAY
// ============================================

// GET activa actual (para el Display)
app.get('/api/mensaje-display', async (req, res) => {
    try {
        const result = await pool.request()
            .query('SELECT id, texto, activa FROM dbo.frases_display WHERE activa = 1');
        const fila = result.recordset[0];
        res.json({
            success: true,
            mensaje: fila ? { texto: fila.texto, activo: true } : { texto: '', activo: false }
        });
    } catch(err) {
        console.error('Error GET mensaje-display:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

// GET listado completo (para Admin)
app.get('/api/frases-display', async (req, res) => {
    try {
        const result = await pool.request()
            .query('SELECT id, texto, activa, creado_en, activado_en FROM dbo.frases_display ORDER BY id DESC');
        res.json({ success: true, frases: result.recordset });
    } catch(err) {
        console.error('Error GET frases-display:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

// POST crear nueva frase
app.post('/api/frases-display', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { texto } = req.body;
        if (!texto || !texto.trim()) {
            return res.status(400).json({ success: false, error: 'El texto no puede estar vacio' });
        }
        const result = await pool.request()
            .input('texto', sql.NVarChar(500), texto.trim())
            .query('INSERT INTO dbo.frases_display (texto, activa) OUTPUT INSERTED.id VALUES (@texto, 0)');
        res.json({ success: true, id: result.recordset[0].id });
    } catch(err) {
        console.error('Error POST frases-display:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

// PUT activar una frase (desactiva todas las demás)
app.put('/api/frases-display/:id/activar', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        await pool.request().query('UPDATE dbo.frases_display SET activa = 0');
        await pool.request()
            .input('id', sql.Int, parseInt(id))
            .query('UPDATE dbo.frases_display SET activa = 1, activado_en = GETDATE() WHERE id = @id');
        res.json({ success: true });
    } catch(err) {
        console.error('Error activar frase:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

// PUT desactivar todas (apagar el mensaje)
app.put('/api/frases-display/desactivar', authenticateToken, requireAdmin, async (req, res) => {
    try {
        await pool.request().query('UPDATE dbo.frases_display SET activa = 0');
        res.json({ success: true });
    } catch(err) {
        console.error('Error desactivar frases:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

// DELETE eliminar frase
app.delete('/api/frases-display/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        await pool.request()
            .input('id', sql.Int, parseInt(id))
            .query('DELETE FROM dbo.frases_display WHERE id = @id');
        res.json({ success: true });
    } catch(err) {
        console.error('Error DELETE frase:', err.message);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ============================================
// STATUS DEL SISTEMA
// ============================================
app.get('/api/status', async (req, res) => {
    const t0 = Date.now();
    try {
        await pool.request().query("SELECT 1");
        const dbMs = Date.now() - t0;

        const contadores = await pool.request().query(
            "SELECT tipo_cliente, ultimo_numero FROM contador_turnos"
        );
        const ultimoReset = await pool.request().query(
            "SELECT TOP 1 fecha_hora FROM turnos_log WHERE accion='RESET_DIARIO' ORDER BY fecha_hora DESC"
        );
        const turnosHoy = await pool.request().query(
            "SELECT COUNT(*) AS total FROM turnos_log WHERE accion='SACAR_TURNO' AND CAST(fecha_hora AS DATE)=CAST(GETDATE() AS DATE)"
        );

        const ultimoResetRow = ultimoReset.recordset[0];
        const turnosHoyRow  = turnosHoy.recordset[0];
        res.json({
            success: true,
            estado: 'online',
            servidor: sqlConfig.server,
            base_datos: sqlConfig.database,
            db_respuesta_ms: dbMs,
            timestamp: new Date().toISOString(),
            uptime_segundos: Math.floor(process.uptime()),
            contadores: contadores.recordset,
            ultimo_reset: ultimoResetRow ? ultimoResetRow.fecha_hora : null,
            turnos_hoy: turnosHoyRow ? turnosHoyRow.total : 0
        });
    } catch (err) {
        res.status(500).json({
            success: false,
            estado: 'error',
            error: err.message,
            timestamp: new Date().toISOString()
        });
    }
});

app.get('/api/health', async (req, res) => {
    try {
        await pool.request().query('SELECT 1');
        res.json({
            success: true,
            message: 'Sistema funcionando correctamente',
            database: 'Conectado',
            servidor: sqlConfig.server,
            base_datos: sqlConfig.database,
            timestamp: new Date().toISOString()
        });
    } catch (err) {
        res.status(500).json({
            success: false,
            message: 'Error en el sistema',
            database: 'Desconectado',
            error: err.message
        });
    }
});

app.use((err, req, res, next) => {
    console.error('Error no manejado:', err);
    res.status(500).json({
        success: false,
        message: 'Error interno del servidor',
        error: err.message
    });
});

// ============================================
// RESET DE CONTADORES - TODOS LOS DÍAS A MEDIANOCHE
// ============================================

cron.schedule('0 0 * * *', async () => {
    try {
        await pool.request().execute('sp_reset_contadores_diario');
        console.log('✔ Contadores reseteados -', new Date().toLocaleDateString());
    } catch (err) {
        console.error('✘ Error al resetear contadores:', err.message);
    }
}, {
    timezone: "America/Montevideo"
});

async function startServer() {
    await connectDB();
    
    app.listen(PORT, () => {
        console.log('═══════════════════════════════════════════');
        console.log(' Servidor corriendo en http://localhost:' + PORT);
        console.log('═══════════════════════════════════════════');
        console.log(' Endpoints disponibles:');
        console.log('   POST   /api/auth/login');
        console.log('   GET    /api/auth/vendedores');
        console.log('   POST   /api/auth/cambiar-password');
        console.log('   POST   /api/auth/crear-vendedor');
        console.log('   POST   /api/queue/sacar-turno');
        console.log('   GET    /api/queue/estado');
        console.log('   POST   /api/queue/llamar-siguiente');
        console.log('   POST   /api/queue/posponer');
        console.log('   POST   /api/queue/finalizar');
        console.log('   POST   /api/queue-system');
        console.log('   GET    /api/estadisticas/hoy');
        console.log('   GET    /api/turnos/periodo');
        console.log('   GET    /api/vendedores/rendimiento');
        console.log('   GET    /api/vendedores');
        console.log('   GET    /api/sesiones/activas');
        console.log('   GET    /api/logs');
        console.log('   GET    /api/health');
        console.log('═══════════════════════════════════════════');
    });
}

process.on('SIGINT', async () => {
    console.log('\n Cerrando servidor...');
    if (pool) await pool.close();
    process.exit(0);
});

async function startWithRetry(retries = 10, delay = 5000) {
    for (let i = 1; i <= retries; i++) {
        try {
            await startServer();
            return;
        } catch(err) {
            console.error(' Intento ' + i + '/' + retries + ' fallido:', err.message);
            if (i < retries) {
                console.log(' Reintentando en ' + (delay/1000) + ' segundos...');
                await new Promise(r => setTimeout(r, delay));
            } else {
                console.error(' No se pudo iniciar el servidor tras ' + retries + ' intentos.');
                process.exit(1);
            }
        }
    }
}
startWithRetry();

module.exports = app;