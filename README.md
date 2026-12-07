# Aisle Offer Canvas

# Projeto: Mac TV — Conversor Inteligente de Ofertas

Desenvolva um aplicativo web privado, profissional e minimalista chamado **Mac TV**, destinado à conversão de artes promocionais de supermercados para TVs horizontais.

**Objetivo:** receber imagens de qualquer proporção (feed, story, quadradas ou horizontais), reorganizar as ofertas em um template predefinido e exportar imagens exatamente em 1920 × 1080 pixels, formato 16:9.

**Interface:** dashboard em tema escuro, moderno, com upload múltiplo, pré-visualização, editor de ajustes e download.

**Motor de conversão:**

- Utilizar backgrounds horizontais previamente cadastrados, sem gerar um novo fundo por IA em cada conversão.
- Permitir selecionar imagens JPG, PNG e WebP.
- Detectar visualmente os blocos de produtos, preços, descrições, marcas, logomarcas e validade, sugerindo recortes que o usuário poderá conferir e ajustar.
- Preservar os recortes originais dos produtos sempre que possível.
- Aplicar ajuste proporcional do tipo `contain` às logomarcas, impedindo cortes.
- Organizar automaticamente as ofertas em grades de 4 ou 6 produtos. Acima de 6, dividir em várias telas.
- Manter a identificação do supermercado à esquerda, ofertas à direita e validade no rodapé.
- Preservar rigorosamente os preços, descrições, quantidades, marcas e unidades. Nunca utilizar IA generativa para inventar números ou substituir embalagens.
- Oferecer modo alternativo de conversão segura, mantendo a arte original inteira quando a separação dos elementos não for confiável.

**Exportação:** JPG de alta qualidade, PNG e ZIP com múltiplas imagens, sempre em 1920 × 1080.

**Tecnologia:** React, TypeScript, Canvas com Konva.js ou Fabric.js e JSZip. Priorizar processamento local no navegador para reduzir latência e custo.

**Primeira versão:** implementar um MVP funcional com upload, prévia, background padrão, editor simples de recortes, composição automática em grade e download. Não implementar pagamentos, gerenciamento de televisões ou serviços de IA pagos nesta fase.

Priorizar velocidade, fidelidade visual, facilidade de uso e um sistema realmente funcional, não apenas uma interface demonstrativa.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://aisle-offer-canvas.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/45680aba-aeca-4b4b-a0c3-ac7c5886d560).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
