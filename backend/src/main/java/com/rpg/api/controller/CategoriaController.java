package com.rpg.api.controller;

import com.rpg.api.exception.ConflitoException;
import com.rpg.api.exception.RecursoNaoEncontradoException;
import com.rpg.api.model.Categoria;
import com.rpg.api.repository.CategoriaRepository;
import com.rpg.api.repository.ItemRepository;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/categorias")
public class CategoriaController {

    private final CategoriaRepository categoriaRepository;
    private final ItemRepository itemRepository;

    public CategoriaController(CategoriaRepository categoriaRepository, ItemRepository itemRepository) {
        this.categoriaRepository = categoriaRepository;
        this.itemRepository = itemRepository;
    }

    // GET /api/categorias  (ordenadas por nome)
    @GetMapping
    public ResponseEntity<List<Categoria>> listar() {
        return ResponseEntity.ok(categoriaRepository.findAll(Sort.by("nome")));
    }

    // GET /api/categorias/{id}
    @GetMapping("/{id}")
    public ResponseEntity<Categoria> buscarPorId(@PathVariable Long id) {
        return ResponseEntity.ok(buscarOuFalhar(id));
    }

    // POST /api/categorias
    @PostMapping
    public ResponseEntity<Categoria> criar(@Valid @RequestBody Categoria categoria) {
        categoriaRepository.findByNomeIgnoreCase(categoria.getNome()).ifPresent(outra -> {
            throw new ConflitoException("Já existe uma categoria com o nome '" + categoria.getNome() + "'");
        });
        categoria.setId(null);
        Categoria salva = categoriaRepository.save(categoria);

        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(salva.getId()).toUri();
        return ResponseEntity.created(location).body(salva);
    }

    // DELETE /api/categorias/{id}  -> 409 se ainda houver itens vinculados
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletar(@PathVariable Long id) {
        Categoria categoria = buscarOuFalhar(id);
        if (itemRepository.existsByCategoriaId(id)) {
            throw new ConflitoException("Não é possível excluir a categoria '" + categoria.getNome()
                    + "' porque existem itens vinculados a ela");
        }
        categoriaRepository.delete(categoria);
        return ResponseEntity.noContent().build();
    }

    private Categoria buscarOuFalhar(Long id) {
        return categoriaRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Categoria com id " + id + " não encontrada"));
    }
}
