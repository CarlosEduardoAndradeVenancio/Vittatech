const express = require('express');
const bcrypt = require('bcrypt');          
const jwt = require('jsonwebtoken');       
const db = require('../db');
const router = express.Router();

router.post('/login', async (req, res, next) => {
    const { cpf, senha } = req.body ?? {};

    try {
        if ( !cpf || !senha ) {
            return res.status(400).json({ erro: 'CPF e senha são obrigatórios' });
        }

        const [usuarios] = await db.query(
            `SELECT cpf, nome, senha
             FROM Usuario
             WHERE cpf = ?`,
            [cpf]
        );
        console.log('achou:', usuarios.length, '| tamanho do hash:', usuarios[0]?.senha.length);
        if (usuarios.length === 0) {
            return res.status(401).json({ erro: 'Credenciais inválidas' });   
        }

        const confere = await bcrypt.compare(senha, usuarios[0].senha);

        if (!confere) {
            return res.status(401).json({ erro: 'Credenciais inválidas' });
        }

        const token = jwt.sign({ cpf }, process.env.JWT_SECRET, {
            expiresIn: process.env.JWT_EXPIRES_IN   
        });
        res.json({ token });

    } catch (erro) {
        return next(erro);
    }
});

module.exports = router;