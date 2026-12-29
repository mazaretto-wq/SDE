# SDE

App web para planificar, cronometrar y registrar sesiones de entrenamiento en cinco módulos: Entrada en calor, Fuerza, Intermitente / Fondos, Pelota y Fútbol. Se instala en el iPhone desde Safari (Compartir → Agregar a inicio) y funciona sin internet.

La solapa Juegos (`games.js`) tiene juegos de reacción, decisión y atención pensados para un iPad: unos se tocan en la pantalla y otros muestran estímulos para responder en la cancha.

Al abrir se elige el equipo; cada uno tiene sus propias sesiones, historial y jugadores.

Los datos se guardan en el aparato y, si se usa el mismo código en varios, se comparten entre ellos con Firebase, sin usuarios (`nube.js`; `vendor/firebase.js` es el SDK oficial empaquetado). No se suben a este repositorio. Las reglas de la base están en `firestore.rules`: solo se entra sabiendo el código. El código no va en este repositorio. No necesita compilación: son archivos estáticos publicados con GitHub Pages.

Al cambiar cualquier archivo, subir el número de versión en `sw.js` para que los celulares se actualicen.

Créditos: tipografía Barlow (OFL, ver `fonts/OFL.txt`) e íconos Material Design Icons (Apache 2.0).
