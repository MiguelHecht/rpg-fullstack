package com.rpg.api.exception;

// Regra de negócio violada pelos dados enviados (vira HTTP 400)
public class DadoInvalidoException extends RuntimeException {
    public DadoInvalidoException(String mensagem) {
        super(mensagem);
    }
}
