function erros(erro, req, res, next) {
    console.error(erro);

    if(res.headersSent) {
        return next(erro);
    }

    return res.status(500).json({ erro: 'Erro interno do servidor' });

}

module.exports = erros;