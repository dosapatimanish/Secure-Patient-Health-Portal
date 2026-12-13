FROM maven:3-eclipse-temurin-25 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src src
# Tests need Docker themselves, so they run in CI rather than in the image build.
RUN mvn -B -q package -DskipTests

FROM eclipse-temurin:25-jre
WORKDIR /app
COPY --from=build /app/target/portal-*.jar app.jar
USER 10001
ENTRYPOINT ["java", "-Duser.timezone=UTC", "-jar", "app.jar"]
