package com.laconic.hongta.kb.service;
import com.laconic.hongta.kb.model.KnowledgeAsk; import java.util.List;
public interface KnowledgeAskService { long ask(String question); List<KnowledgeAsk> list(); void answer(long id, String answer); }
