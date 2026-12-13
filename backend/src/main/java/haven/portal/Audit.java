package haven.portal;

import java.util.Collection;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Who touched which record. Identifiers only: never names or medical content. */
@Component
class Audit {
    private static final Logger LOG = LoggerFactory.getLogger("haven.audit");

    void record(String user, String action, String type, Collection<?> ids) {
        if (!ids.isEmpty()) {
            LOG.info("user={} action={} type={} ids={}", user, action, type, ids);
        }
    }
}
