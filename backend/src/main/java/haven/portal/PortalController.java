package haven.portal;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Validator;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Base64;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
class PortalController {
    record Key(String kid, String key) {}

    record Contact(@NotBlank @Email @Size(max = 200) String email, @NotBlank @Size(max = 40) String phone) {}

    record Activation(@NotNull Boolean active) {}

    private final PortalService portal;
    private final Envelopes envelopes;
    private final Keys keys;
    private final Validator validator;

    PortalController(PortalService portal, Envelopes envelopes, Keys keys, Validator validator) {
        this.portal = portal;
        this.envelopes = envelopes;
        this.keys = keys;
        this.validator = validator;
    }

    @GetMapping("/cache-key")
    Key cacheKey(JwtAuthenticationToken caller) {
        return key("cache", caller);
    }

    @GetMapping("/payload-key")
    Key payloadKey(JwtAuthenticationToken caller) {
        return key("payload", caller);
    }

    @GetMapping("/portal")
    Envelopes.Envelope read(JwtAuthenticationToken caller, HttpServletRequest request) {
        return respond(account(caller), caller, request);
    }

    @PatchMapping("/profile")
    Envelopes.Envelope profile(JwtAuthenticationToken caller, HttpServletRequest request,
            @RequestBody Envelopes.Envelope body) {
        UUID user = account(caller);
        Contact contact = open(body, caller, request, Contact.class);
        portal.updateContact(user, contact.email(), contact.phone());
        return respond(user, caller, request);
    }

    @PatchMapping("/users/{index}")
    Envelopes.Envelope user(JwtAuthenticationToken caller, HttpServletRequest request,
            @PathVariable int index, @RequestBody Envelopes.Envelope body) {
        UUID admin = account(caller);
        Activation activation = open(body, caller, request, Activation.class);
        portal.setActive(admin, index, activation.active());
        return respond(admin, caller, request);
    }

    private Key key(String purpose, JwtAuthenticationToken caller) {
        account(caller);
        return new Key(Envelopes.KEY_ID,
                Base64.getEncoder().encodeToString(keys.userKey(purpose, caller.getName())));
    }

    private UUID account(JwtAuthenticationToken caller) {
        return portal.activeAccount(caller.getName());
    }

    private <T> T open(Envelopes.Envelope body, JwtAuthenticationToken caller,
            HttpServletRequest request, Class<T> type) {
        T value = envelopes.open(body, exchange("request", caller, request), type);
        if (value == null || !validator.validate(value).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid values");
        }
        return value;
    }

    private Envelopes.Envelope respond(UUID user, JwtAuthenticationToken caller, HttpServletRequest request) {
        Set<String> roles = caller.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(a -> a.startsWith("ROLE_"))
                .map(a -> a.substring(5))
                .collect(Collectors.toSet());
        return envelopes.seal(portal.view(user, roles), exchange("response", caller, request));
    }

    private static Envelopes.Exchange exchange(String direction, JwtAuthenticationToken caller,
            HttpServletRequest request) {
        String path = request.getRequestURI().substring((request.getContextPath() + "/api/").length());
        return new Envelopes.Exchange(direction, request.getMethod(), path, caller.getName());
    }
}
