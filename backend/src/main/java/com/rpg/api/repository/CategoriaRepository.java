package com.rpg.api.repository;

import com.rpg.api.model.Categoria;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CategoriaRepository extends JpaRepository<Categoria, Long> {

    // Usado para impedir nomes de categoria duplicados
    Optional<Categoria> findByNomeIgnoreCase(String nome);
}
