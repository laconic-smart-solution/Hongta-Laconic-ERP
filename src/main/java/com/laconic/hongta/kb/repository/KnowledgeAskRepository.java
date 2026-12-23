package com.laconic.hongta.kb.repository;
import com.laconic.hongta.kb.model.KnowledgeAsk; import java.util.List;
public interface KnowledgeAskRepository { long ask(String question, String askedBy); List<KnowledgeAsk> list(); void answer(long id, String answer); }
