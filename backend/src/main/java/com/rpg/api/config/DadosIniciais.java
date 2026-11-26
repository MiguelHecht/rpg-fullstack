package com.rpg.api.config;

import com.rpg.api.model.Categoria;
import com.rpg.api.repository.CategoriaRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Popula categorias padrão na primeira execução, para o select do frontend já ter opções.
 * Só roda se a tabela estiver vazia (não duplica dados ao reiniciar).
 */
@Component
public class DadosIniciais implements CommandLineRunner {

    private final CategoriaRepository categoriaRepository;

    public DadosIniciais(CategoriaRepository categoriaRepository) {
        this.categoriaRepository = categoriaRepository;
    }

    @Override
    public void run(String... args) {
        if (categoriaRepository.count() == 0) {
            List.of("Arma", "Armadura", "Poção", "Acessório", "Material")
                    .forEach(nome -> categoriaRepository.save(new Categoria(nome)));
        }
    }
}
