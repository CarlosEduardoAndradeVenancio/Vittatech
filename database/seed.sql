CREATE DATABASE IF NOT EXISTS estufa_db;
USE estufa_db;

CREATE TABLE Estufa (
    id_estufa   INT AUTO_INCREMENT,
    nome_estufa VARCHAR(250) NOT NULL,
    detalhes_estufa TEXT,
    ativo_estufa BOOLEAN NOT NULL DEFAULT TRUE,


    CONSTRAINT pk_estufa PRIMARY KEY (id_estufa)
);

CREATE TABLE Planta (
    id_planta   INT AUTO_INCREMENT,
    nome_planta VARCHAR(250) NOT NULL,
    variedade   VARCHAR(250) NOT NULL,
    detalhes_planta TEXT,
    ativo_planta BOOLEAN NOT NULL DEFAULT TRUE,


    CONSTRAINT pk_planta PRIMARY KEY (id_planta)
);

CREATE TABLE Cultivo (
    id_cultivo         INT AUTO_INCREMENT,
    id_estufa          INT NOT NULL,
    id_planta          INT NOT NULL,
    valor_investimento DECIMAL(10,2),
    tipo_plantio       VARCHAR(50),
    data_plantio       DATE NOT NULL DEFAULT (CURRENT_DATE),
    data_fim           DATE NULL,
    CONSTRAINT pk_cultivo PRIMARY KEY (id_cultivo),
    CONSTRAINT fk_cultivo_estufa FOREIGN KEY (id_estufa)
        REFERENCES Estufa (id_estufa),
    CONSTRAINT fk_cultivo_planta FOREIGN KEY (id_planta)
        REFERENCES Planta (id_planta),
    CONSTRAINT chk_datas_cultivo
        CHECK (data_fim IS NULL OR data_fim >= data_plantio)
);

CREATE TABLE Aplicacao (
    id_aplicacao        INT AUTO_INCREMENT,
    nome_planta_aplicada VARCHAR(250) NOT NULL,
    valor_aplicacao     DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    dia_inicial         INT NOT NULL,
    dia_final           INT NOT NULL,
    detalhes_aplicacao  TEXT,
    ativo_aplicacao BOOLEAN NOT NULL DEFAULT TRUE,


    CONSTRAINT pk_aplicacao PRIMARY KEY (id_aplicacao),
    CONSTRAINT chk_dias_aplicacao
        CHECK (dia_final > dia_inicial)
);

CREATE TABLE Adubo (
    id_adubo    INT AUTO_INCREMENT,
    nome_adubo  VARCHAR(250) NOT NULL,
    marca_adubo VARCHAR(250) NOT NULL,
    valor_adubo DECIMAL(10,2) NOT NULL,
    peso_adubo  DECIMAL(10,3) NOT NULL,
    unidade     VARCHAR(5) NOT NULL,
    ativo_adubo BOOLEAN NOT NULL DEFAULT TRUE,

    CONSTRAINT pk_adubo PRIMARY KEY (id_adubo)
);

CREATE TABLE Saida (
    id_saida        INT AUTO_INCREMENT,
    id_cultivo      INT NOT NULL,
    data_saida      DATE NOT NULL DEFAULT (CURRENT_DATE),
    quantidade_saida INT NOT NULL,
    valor_saida     DECIMAL(10,2) NOT NULL  DEFAULT 0.00,
    destinatario      VARCHAR(200) NOT NULL,

    CONSTRAINT pk_saida PRIMARY KEY (id_saida),
    CONSTRAINT fk_saida_cultivo FOREIGN KEY (id_cultivo)
        REFERENCES Cultivo (id_cultivo),
    CONSTRAINT chk_quantidade_saida
        CHECK (quantidade_saida > 0)
);

CREATE TABLE Usuario (
    cpf   CHAR(11) NOT NULL,
    nome  VARCHAR(250) NOT NULL,
    senha VARCHAR(250) NOT NULL,
    CONSTRAINT pk_usuario PRIMARY KEY (cpf)
);

CREATE TABLE Cultivo_Aplicacao (
    id_cultivo   INT NOT NULL,
    id_aplicacao INT NOT NULL,
    data_vinculo TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_cultivo_aplicacao PRIMARY KEY (id_cultivo, id_aplicacao),
    CONSTRAINT fk_ca_cultivo FOREIGN KEY (id_cultivo)
        REFERENCES Cultivo (id_cultivo),
    CONSTRAINT fk_ca_aplicacao FOREIGN KEY (id_aplicacao)
        REFERENCES Aplicacao (id_aplicacao)
);

CREATE TABLE Adubo_Aplicacao (
    id_aplicacao   INT NOT NULL,
    id_adubo       INT NOT NULL,
    peso_aplicacao DECIMAL(10,3) NOT NULL,
    unidade        VARCHAR(5) NOT NULL,
    CONSTRAINT pk_adubo_aplicacao PRIMARY KEY (id_aplicacao, id_adubo),
    CONSTRAINT fk_aa_aplicacao FOREIGN KEY (id_aplicacao)
        REFERENCES Aplicacao (id_aplicacao),
    CONSTRAINT fk_aa_adubo FOREIGN KEY (id_adubo)
        REFERENCES Adubo (id_adubo)
);