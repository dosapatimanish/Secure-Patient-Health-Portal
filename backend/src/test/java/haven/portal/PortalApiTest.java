package haven.portal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.json.JsonMapper;

@Testcontainers
@SpringBootTest(properties = {
        "HAVEN_DB_PASSWORD=unused",
        "haven.issuer=https://issuer.test/realms/haven",
        "haven.audience=haven-api",
        // Fixed bytes for tests only.
        "haven.payload-key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "haven.db-key=AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE="
})
@AutoConfigureMockMvc
@Import(PortalApiTest.Tokens.class)
@ExtendWith(OutputCaptureExtension.class)
class PortalApiTest {
    @Container
    @ServiceConnection
    static final PostgreSQLContainer DATABASE = new PostgreSQLContainer("postgres:18");

    static final String ISSUER = "https://issuer.test/realms/haven";
    static final RSAKey SIGNER = newKey();

    /** Real signature, issuer and audience checks, with a local key pair. */
    @TestConfiguration
    static class Tokens {
        @Bean
        @Primary
        JwtDecoder testDecoder() throws JOSEException {
            var decoder = NimbusJwtDecoder.withPublicKey(SIGNER.toRSAPublicKey()).build();
            decoder.setJwtValidator(SecurityConfig.validator(ISSUER, "haven-api"));
            return decoder;
        }
    }

    @Autowired MockMvc mvc;
    @Autowired Envelopes envelopes;
    @Autowired JdbcTemplate jdbc;
    @Autowired JsonMapper json;

    @BeforeEach
    void enableEveryone() {
        jdbc.update("update app_user set active = true");
    }

    static RSAKey newKey() {
        try {
            return new RSAKeyGenerator(2048).generate();
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
    }

    static String token(RSAKey key, String issuer, String audience, Instant expiry, UUID user, String... roles) {
        try {
            var claims = new JWTClaimsSet.Builder()
                    .subject(user.toString())
                    .issuer(issuer)
                    .audience(audience)
                    .expirationTime(Date.from(expiry))
                    .claim("realm_access", Map.of("roles", List.of(roles)))
                    .build();
            var jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.RS256), claims);
            jwt.sign(new RSASSASigner(key));
            return jwt.serialize();
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
    }

    static String token(UUID user, String... roles) {
        return token(SIGNER, ISSUER, "haven-api", Instant.now().plusSeconds(300), user, roles);
    }

    static String maya() {
        return token(DemoData.PATIENT, "patient");
    }

    static String sarah() {
        return token(DemoData.DOCTOR, "doctor");
    }

    static String alex() {
        return token(DemoData.ADMIN, "admin");
    }

    static MockHttpServletRequestBuilder bearer(MockHttpServletRequestBuilder request, String token) {
        return request.header("Authorization", "Bearer " + token);
    }

    int status(MockHttpServletRequestBuilder request) throws Exception {
        return mvc.perform(request).andReturn().getResponse().getStatus();
    }

    String body(String token) throws Exception {
        var response = mvc.perform(bearer(get("/api/portal"), token)).andReturn().getResponse();
        assertThat(response.getStatus()).isEqualTo(200);
        return response.getContentAsString();
    }

    PortalService.Portal open(String body, UUID user) {
        return envelopes.open(json.readValue(body, Envelopes.Envelope.class),
                new Envelopes.Exchange("response", "GET", "portal", user.toString()), PortalService.Portal.class);
    }

    MockHttpServletRequestBuilder send(String url, String sealedFor, Object value, UUID user, String token) {
        var sealed = envelopes.seal(value, new Envelopes.Exchange("request", "PATCH", sealedFor, user.toString()));
        return bearer(patch("/api/" + url), token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(sealed));
    }

    MockHttpServletRequestBuilder change(String path, Object value, UUID user, String token) {
        return send(path, path, value, user, token);
    }

    static Stream<Arguments> endpoints() {
        return Stream.of(
                Arguments.of(HttpMethod.GET, "/api/portal", List.of()),
                Arguments.of(HttpMethod.GET, "/api/cache-key", List.of()),
                Arguments.of(HttpMethod.GET, "/api/payload-key", List.of()),
                Arguments.of(HttpMethod.PATCH, "/api/profile", List.of("doctor", "admin")),
                Arguments.of(HttpMethod.PATCH, "/api/users/0", List.of("patient", "doctor")));
    }

    @ParameterizedTest(name = "{0} {1} is closed to outsiders")
    @MethodSource("endpoints")
    void forbiddenAccess(HttpMethod method, String path, List<String> wrongRoles) throws Exception {
        Supplier<MockHttpServletRequestBuilder> call = () -> MockMvcRequestBuilders.request(method, path)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}");
        var later = Instant.now().plusSeconds(300);
        String[] all = {"patient", "doctor", "admin"};

        assertThat(status(call.get())).as("no token").isEqualTo(401);
        var invalid = List.of(
                token(SIGNER, "https://elsewhere.test", "haven-api", later, DemoData.PATIENT, all),
                token(SIGNER, ISSUER, "another-api", later, DemoData.PATIENT, all),
                token(SIGNER, ISSUER, "haven-api", Instant.now().minusSeconds(600), DemoData.PATIENT, all),
                token(newKey(), ISSUER, "haven-api", later, DemoData.PATIENT, all));
        for (String bad : invalid) {
            assertThat(status(bearer(call.get(), bad))).as("bad token").isEqualTo(401);
        }
        for (String role : wrongRoles) {
            assertThat(status(bearer(call.get(), token(DemoData.PATIENT, role)))).as(role).isEqualTo(403);
        }
        assertThat(status(bearer(call.get(), token(DemoData.PATIENT)))).as("no role").isEqualTo(403);
        // A body is needed to get past request parsing to the account check.
        assertThat(status(bearer(call.get(), token(UUID.randomUUID(), all)))).as("unknown account")
                .isEqualTo(403);
        jdbc.update("update app_user set active = false");
        for (UUID user : List.of(DemoData.PATIENT, DemoData.DOCTOR, DemoData.ADMIN)) {
            assertThat(status(bearer(call.get(), token(user, all)))).as("disabled").isEqualTo(403);
        }
    }

    @Test
    void eachRoleSeesOnlyItsOwnData() throws Exception {
        var patient = open(body(maya()), DemoData.PATIENT);
        assertThat(patient.patients()).extracting(PortalService.PatientView::id).containsExactly("PT-1040");
        assertThat(patient.records()).hasSize(3);
        assertThat(patient.appointments()).hasSize(2);
        assertThat(patient.users()).isEmpty();

        var doctor = open(body(sarah()), DemoData.DOCTOR);
        assertThat(doctor.patients()).extracting(PortalService.PatientView::id)
                .containsExactly("PT-1040", "PT-1041", "PT-1042");
        assertThat(doctor.records()).isEmpty();
        assertThat(doctor.appointments()).isEmpty();

        var admin = open(body(alex()), DemoData.ADMIN);
        assertThat(admin.patients()).isEmpty();
        assertThat(admin.records()).isEmpty();
        assertThat(admin.users()).hasSize(3);
    }

    @Test
    void responsesAreSealedForOneUser() throws Exception {
        var body = body(maya());
        assertThat(body).doesNotContain("Maya", "blood");
        assertThatThrownBy(() -> open(body, DemoData.DOCTOR)).hasMessageContaining("Unreadable payload");
    }

    @Test
    void refusesPlainMisdirectedAndInvalidBodies() throws Exception {
        var plain = bearer(patch("/api/profile"), maya())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"a@example.com\",\"phone\":\"1\"}");
        assertThat(status(plain)).isEqualTo(400);
        var values = Map.of("email", "a@example.com", "phone", "1");
        assertThat(status(send("profile", "users/0", values, DemoData.PATIENT, maya()))).isEqualTo(400);
        var invalid = Map.of("email", "not-an-email", "phone", "");
        assertThat(status(change("profile", invalid, DemoData.PATIENT, maya()))).isEqualTo(400);
    }

    @Test
    void savesContactDetails() throws Exception {
        var values = Map.of("email", "new@example.com", "phone", "202-555-0199");
        assertThat(status(change("profile", values, DemoData.PATIENT, maya()))).isEqualTo(200);
        assertThat(open(body(maya()), DemoData.PATIENT).patients().getFirst().email())
                .isEqualTo("new@example.com");
    }

    @Test
    void adminDisablesAndRestoresAccessButNotTheirOwn() throws Exception {
        var off = Map.of("active", false);
        var on = Map.of("active", true);
        assertThat(status(change("users/1", off, DemoData.ADMIN, alex()))).isEqualTo(200);
        assertThat(status(bearer(get("/api/portal"), sarah()))).isEqualTo(403);
        assertThat(status(change("users/1", on, DemoData.ADMIN, alex()))).isEqualTo(200);
        assertThat(status(bearer(get("/api/portal"), sarah()))).isEqualTo(200);
        assertThat(status(change("users/2", off, DemoData.ADMIN, alex()))).isEqualTo(409);
        assertThat(status(change("users/99", off, DemoData.ADMIN, alex()))).isEqualTo(404);
    }

    @Test
    void databaseHoldsNoReadableText() {
        var values = jdbc.queryForList("""
                select name from patient union all
                select email from patient union all
                select phone from patient union all
                select name from app_user union all
                select title from medical_record union all
                select summary from medical_record union all
                select location from appointment
                """, byte[].class);
        assertThat(values).isNotEmpty().allSatisfy(value ->
                assertThat(new String(value, StandardCharsets.ISO_8859_1))
                        .doesNotContain("Maya", "example.com", "202-555", "blood", "Clinic"));
    }

    @Test
    void auditNamesRecordsWithoutMedicalData(CapturedOutput output) throws Exception {
        var token = maya();
        body(token);
        assertThat(output).contains("user=" + DemoData.PATIENT + " action=read type=medical_record ids=[");
        assertThat(output.getAll()).doesNotContain("Maya", "blood", "example.com", "Clinic", token);
    }

    @Test
    void onlyHealthIsPublic() throws Exception {
        assertThat(status(get("/actuator/health"))).isEqualTo(200);
        assertThat(status(get("/actuator/env"))).isEqualTo(401);
        assertThat(status(bearer(get("/actuator/env"), alex()))).isEqualTo(403);
    }
}
