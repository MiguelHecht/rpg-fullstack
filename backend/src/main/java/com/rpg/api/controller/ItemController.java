package com.rpg.api.controller;

import com.rpg.api.exception.ConflitoException;
import com.rpg.api.exception.DadoInvalidoException;
import com.rpg.api.exception.RecursoNaoEncontradoException;
import com.rpg.api.model.Categoria;
import com.rpg.api.model.Item;
import com.rpg.api.repository.CategoriaRepository;
import com.rpg.api.repository.ItemRepository;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/itens")
public class ItemController {

    private final ItemRepository itemRepository;
    private final CategoriaRepository categoriaRepository;

    public ItemController(ItemRepository itemRepository, CategoriaRepository categoriaRepository) {
        this.itemRepository = itemRepository;
        this.categoriaRepository = categoriaRepository;
    }

    // GET /api/itens  ou  GET /api/itens?nome=espada
    @GetMapping
    public ResponseEntity<List<Item>> listar(@RequestParam(required = false) String nome) {
        List<Item> itens = (nome == null || nome.isBlank())
                ? itemRepository.findAll()
                : itemRepository.findByNomeContainingIgnoreCase(nome);
        return ResponseEntity.ok(itens);
    }

    // GET /api/itens/{id}
    @GetMapping("/{id}")
    public ResponseEntity<Item> buscarPorId(@PathVariable Long id) {
        return ResponseEntity.ok(buscarOuFalhar(id));
    }

    // POST /api/itens   (corpo: ..., "categoria": {"id": 1})
    @PostMapping
    public ResponseEntity<Item> criar(@Valid @RequestBody Item item) {
        verificarNomeDuplicado(item.getNome(), null);
        item.setId(null); // garante INSERT, mesmo se o cliente enviar id
        item.setCategoria(buscarCategoria(item.getCategoria()));
        Item salvo = itemRepository.save(item);

        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(salvo.getId()).toUri();
        return ResponseEntity.created(location).body(salvo);
    }

    // PUT /api/itens/{id}
    @PutMapping("/{id}")
    public ResponseEntity<Item> atualizar(@PathVariable Long id, @Valid @RequestBody Item dados) {
        Item existente = buscarOuFalhar(id);
        verificarNomeDuplicado(dados.getNome(), id);

        existente.setNome(dados.getNome());
        existente.setRaridade(dados.getRaridade());
        existente.setPreco(dados.getPreco());
        existente.setNivelMinimo(dados.getNivelMinimo());
        existente.setCategoria(buscarCategoria(dados.getCategoria()));

        return ResponseEntity.ok(itemRepository.save(existente));
    }

    // DELETE /api/itens/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletar(@PathVariable Long id) {
        itemRepository.delete(buscarOuFalhar(id));
        return ResponseEntity.noContent().build();
    }

    // Busca o item ou lança 404
    private Item buscarOuFalhar(Long id) {
        return itemRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Item com id " + id + " não encontrado"));
    }

    // O cliente envia só {"id": X}; aqui carregamos a categoria real do banco (ou lançamos 400)
    private Categoria buscarCategoria(Categoria referencia) {
        if (referencia == null || referencia.getId() == null) {
            throw new DadoInvalidoException("Informe a categoria pelo id: \"categoria\": {\"id\": 1}");
        }
        return categoriaRepository.findById(referencia.getId())
                .orElseThrow(() -> new DadoInvalidoException(
                        "A categoria com id " + referencia.getId() + " não existe"));
    }

    // Lança 409 se já existir outro item com o mesmo nome
    private void verificarNomeDuplicado(String nome, Long idAtual) {
        itemRepository.findByNomeIgnoreCase(nome).ifPresent(outro -> {
            if (!outro.getId().equals(idAtual)) {
                throw new ConflitoException("Já existe um item com o nome '" + nome + "'");
            }
        });
    }
}
