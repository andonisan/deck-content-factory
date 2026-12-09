# Fuentes

Las fuentes de los temas van aquí, como ficheros `woff2` con el subconjunto latino, para que un deck funcione sin red. Todas tienen la licencia SIL Open Font License 1.1, que permite usarlas y redistribuirlas, y salen de los paquetes `@fontsource/<familia>` de npm, que declaran esa licencia.

Anton, Architects Daughter, Bangers, Barlow, Big Shoulders Display, Bricolage Grotesque, Caveat, Comic Neue, Cormorant Garamond, Courier Prime, DM Serif Display, Doto, IM Fell English, IM Fell English SC, Instrument Serif, JetBrains Mono, Jura, Kalam, Newsreader, Outfit, Pixelify Sans, Schibsted Grotesk, Share Tech Mono, Syne, Unbounded y VT323.

Para añadir otra: `npm pack @fontsource/<familia>`, comprobar su licencia en el `package.json` del paquete y copiar solo los `files/<familia>-latin-<peso>-normal.woff2` que use el tema.
