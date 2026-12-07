# imagen para publicar la API en internet (por ejemplo en Render)
# primero se compila el código con el JDK, y después se corre con una imagen más liviana que solo trae el JRE

FROM eclipse-temurin:21-jdk AS compilar
WORKDIR /app
COPY src ./src
RUN mkdir out && javac -d out src/*.java

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=compilar /app/out ./out

# el servicio de internet manda el puerto en la variable PORT; los datos se guardan en datos.json dentro del contenedor
# (en los planes gratis ese archivo se pierde cada vez que el servicio se reinicia, y vuelven los datos de prueba)
CMD ["java", "-XX:MaxRAMPercentage=70", "-cp", "out", "Servidor"]
