package com.laconic.hongta.kb.serviceimpl;
import com.laconic.hongta.common.AccessGuard; import com.laconic.hongta.common.BusinessException; import com.laconic.hongta.kb.model.KnowledgeAsk; import com.laconic.hongta.kb.repository.KnowledgeAskRepository; import com.laconic.hongta.kb.service.KnowledgeAskService;
import java.util.List; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional;
@Service public class KnowledgeAskServiceImpl implements KnowledgeAskService {
    private final KnowledgeAskRepository asks; private final AccessGuard access;
    public KnowledgeAskServiceImpl(KnowledgeAskRepository asks, AccessGuard access) { this.asks = asks; this.access = access; }
    @Transactional public long ask(String question) { access.requirePage("productkb"); if (question == null || question.isBlank()) throw new BusinessException("Question is required"); return asks.ask(question.trim(), access.current().email()); }
    @Transactional(readOnly = true) public List<KnowledgeAsk> list() { access.requirePage("productkb"); return asks.list(); }
    @Transactional public void answer(long id, String answer) { access.requireCap("edit"); if (answer == null || answer.isBlank()) throw new BusinessException("Answer is required"); asks.answer(id, answer.trim()); }
}
