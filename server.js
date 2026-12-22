const express = require('express');
const db = require('./db');
const supabase = require('./supabase');

const app = express();

app.use(express.json());
app.use(express.static('public'));

app.get('/api/test', async (req, res) => {
    try {
        const result = await db.query(`
            SELECT
                current_database() AS database,
                NOW() AS waktu
        `);

        res.json({
            status: 'connected',
            data: result.rows[0]
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            status: 'failed',
            message: 'Koneksi database gagal'
        });
    }
});

app.get('/api/mahasiswa', async (req, res) => {
    try {
        const result = await db.query(`
            SELECT
                m.nim,
                m.nama,
                m.kode_prodi,
                p.nama_prodi,
                m.angkatan,
                m.ipk
            FROM public.mahasiswa m
            INNER JOIN public.program_studi p
                ON m.kode_prodi = p.kode_prodi
            ORDER BY m.nim
        `);

        res.json(result.rows);

    } catch (error) {
        res.status(500).json({
            error: 'Gagal mengambil data'
        });
    }
});

app.post('/api/mahasiswa', async (req, res) => {
    try {
        const {
            nim, nama, kode_prodi, angkatan, ipk
        } = req.body;

        if (!nim || !nama || !kode_prodi ||
            !Number.isInteger(angkatan) ||
            typeof ipk !== 'number' ||
            !Number.isFinite(ipk) ||
            ipk < 0 || ipk > 4) {

            return res.status(400).json({
                error: 'Data mahasiswa tidak valid'
            });
        }

        const result = await db.query(`
            INSERT INTO public.mahasiswa
            (nim, nama, kode_prodi, angkatan, ipk)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `, [nim, nama, kode_prodi, angkatan, ipk]);

        res.status(201).json(result.rows[0]);

    } catch (error) {
        if (error.code === '23505') {
            return res.status(409).json({
                error: 'NIM sudah terdaftar'
            });
        }

        if (error.code === '23503') {
            return res.status(400).json({
                error: 'Program studi tidak tersedia'
            });
        }

        res.status(500).json({
            error: 'Gagal menambahkan mahasiswa'
        });
    }
});

app.put('/api/mahasiswa/:nim', async (req, res) => {
    try {
        const { nim } = req.params;
        const { ipk } = req.body;

        if (typeof ipk !== 'number' ||
            !Number.isFinite(ipk) ||
            ipk < 0 || ipk > 4) {

            return res.status(400).json({
                error: 'IPK harus antara 0 dan 4'
            });
        }

        const result = await db.query(`
            UPDATE public.mahasiswa
            SET ipk = $1
            WHERE nim = $2
            RETURNING *
        `, [ipk, nim]);

        if (result.rowCount === 0) {
            return res.status(404).json({
                error: 'Mahasiswa tidak ditemukan'
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        res.status(500).json({
            error: 'Gagal memperbarui mahasiswa'
        });
    }
});

app.delete('/api/mahasiswa/:nim', async (req, res) => {
    try {
        const { nim } = req.params;

        const result = await db.query(`
            DELETE FROM public.mahasiswa
            WHERE nim = $1
            RETURNING nim
        `, [nim]);

        if (result.rowCount === 0) {
            return res.status(404).json({
                error: 'Mahasiswa tidak ditemukan'
            });
        }

        res.json({
            message: 'Mahasiswa berhasil dihapus'
        });

    } catch (error) {
        if (error.code === '23503') {
            return res.status(409).json({
                error: 'Mahasiswa masih memiliki KRS'
            });
        }

        res.status(500).json({
            error: 'Gagal menghapus mahasiswa'
        });
    }
});

app.get('/api/sdk/prodi', async (req, res) => {
    const { data, error } = await supabase
        .from('program_studi')
        .select('*')
        .order('kode_prodi');

    if (error) {
        return res.status(500).json({
            error: 'Gagal mengambil program studi'
        });
    }

    res.json(data);
});

app.get('/api/krs', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM public.v_krs_mahasiswa ORDER BY nim, kode_mk'
    );
    res.json(result.rows);
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ error: 'Gagal mengambil data KRS' });
  }
});

app.get('/api/statistik/prodi', async (req, res) => {
  try {
    const result = await db.query(`
      SELECT
        p.kode_prodi,
        p.nama_prodi,
        COUNT(m.nim)::int AS jumlah_mahasiswa,
        ROUND(AVG(m.ipk), 2) AS rata_rata_ipk,
        MAX(m.ipk) AS ipk_tertinggi
      FROM public.program_studi p
      LEFT JOIN public.mahasiswa m ON p.kode_prodi = m.kode_prodi
      GROUP BY p.kode_prodi, p.nama_prodi
      ORDER BY p.kode_prodi
    `);
    res.json(result.rows);
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ error: 'Gagal mengambil statistik' });
  }
});

app.get('/api/tes-rls', async (req, res) => {
  const { data, error } = await supabase
    .from('mahasiswa')
    .select('*');

  res.json({ data, error });
});

app.get('/api/jumlah-mk', async (req, res) => {
  try {
    const result = await db.query('SELECT COUNT(*)::int AS jumlah FROM public.mata_kuliah');
    res.json(result.rows[0]);
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ error: 'Gagal menghitung mata kuliah' });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, '127.0.0.1', () => {
    console.log(`http://localhost:${PORT}`);
});

