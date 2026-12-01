"""Sanitizacao do HTML de documentos juridicos (criacao, edicao e importacao).

O editor (TipTap) produz um vocabulario proprio (tabelas, alinhamento, mark
de destaque), entao a allowlist AQUI e mais ampla que a de sugestoes de IA
(app/ia/guardrails/saida.py, que so aceita prosa). As duas regras sao as
mesmas:

- tags fora da lista sao desembrulhadas (o texto permanece);
- `script`/`style`/`iframe`/etc. sao descartados JUNTO com o conteudo;
- nenhum atributo sobrevive, exceto `colspan`/`rowspan`/`scope` e um `style`
  restrito a propriedades inofensivas (alinhamento, cor, peso da fonte).

Ponta da lança: todo HTML gravado por DocumentoService passa por aqui, entao
tambem cobre o importador `.html` do frontend e o conteudo vindo da IA. O
segundo ponto e o frontend (geracao de PDF), que aplica a mesma regra em
`lib/documentos.js`.
"""

from html import escape
from html.parser import HTMLParser
import re

# Vocabulario do editor TipTap + formatos comuns de HTML importado.
TAGS_PERMITIDAS = {
    "p", "h1", "h2", "h3", "h4", "h5", "h6",
    "ul", "ol", "li", "dl", "dt", "dd",
    "blockquote", "hr", "br", "pre", "code",
    "strong", "b", "em", "i", "u", "s", "strike", "del",
    "sub", "sup", "mark", "span", "a",
    "table", "thead", "tbody", "tfoot", "tr", "th", "td",
    "caption", "colgroup", "col",
}
_TAGS_VAZIAS = {"br", "hr", "col"}

# Conteudo descartado INTEIRO (nunca e seguro exibir/gerar PDF deles).
_DESCARTAR_CONTEUDO = {
    "script", "style", "iframe", "object", "embed", "template",
    "noscript", "svg", "math", "form", "input", "button", "select",
    "option", "textarea", "video", "audio", "source", "link", "meta",
    "head", "title",
}

ATRIBUTOS_TABELA = {"colspan", "rowspan", "scope"}

# Propriedades aceitas em `style="..."` (nenhuma carrega URL ou script).
_PROPRIEDADES_STYLE = {
    "text-align", "color", "background-color",
    "font-weight", "font-style", "font-size",
    "text-decoration", "vertical-align", "width",
}
# Valor de estilo: letras/digitos e pontuacao inofensiva - bloqueia `url(`,
# `javascript:`, `expression(` e qualquer carregamento externo.
_SEGURO_STYLE = re.compile(r"[#a-zA-Z0-9(),.%\s:/-]+")


def _estilo_limpo(valor: str) -> str:
    """Mantem apenas declaracoes da allowlist com valor seguro."""
    declaracoes = []
    for item in valor.split(";"):
        if ":" not in item:
            continue
        prop, _, vlr = item.partition(":")
        prop = prop.strip().lower()
        vlr = vlr.strip()
        if prop not in _PROPRIEDADES_STYLE:
            continue
        if not vlr or len(vlr) > 64:
            continue
        if not _SEGURO_STYLE.fullmatch(vlr):
            continue
        declaracoes.append(f"{prop}: {vlr}")
    return "; ".join(declaracoes)


class _SaneadorDocumento(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.saida: list[str] = []
        self._abertas: list[str] = []
        self._ignorar = 0

    # -------------------------------------------------------------- tags
    def handle_starttag(self, tag: str, attrs) -> None:
        if tag in _DESCARTAR_CONTEUDO:
            self._ignorar += 1
            return
        if self._ignorar or tag not in TAGS_PERMITIDAS:
            return
        self.saida.append(f"<{tag}{self._atributos(attrs)}>")
        if tag not in _TAGS_VAZIAS:
            self._abertas.append(tag)

    def handle_startendtag(self, tag: str, attrs) -> None:
        if not self._ignorar and tag in TAGS_PERMITIDAS:
            self.saida.append(f"<{tag}{self._atributos(attrs)}>")

    def handle_endtag(self, tag: str) -> None:
        if tag in _DESCARTAR_CONTEUDO:
            self._ignorar = max(0, self._ignorar - 1)
            return
        if self._ignorar or tag not in TAGS_PERMITIDAS or tag in _TAGS_VAZIAS:
            return
        if tag in self._abertas:
            while self._abertas:
                aberta = self._abertas.pop()
                self.saida.append(f"</{aberta}>")
                if aberta == tag:
                    break

    def handle_data(self, data: str) -> None:
        if not self._ignorar:
            self.saida.append(escape(data, quote=False))

    # ------------------------------------------------------- atributos
    def _atributos(self, attrs) -> str:
        permitidos: list[str] = []
        for nome, valor in attrs:
            nome = (nome or "").lower()
            valor = valor or ""
            if nome in ATRIBUTOS_TABELA and valor.isdigit() and int(valor) <= 1000:
                permitidos.append(f'{nome}="{valor}"')
            elif nome == "style":
                limpo = _estilo_limpo(valor)
                if limpo:
                    permitidos.append(f'style="{escape(limpo, quote=True)}"')
        return "".join(f" {a}" for a in permitidos)

    def resultado(self) -> str:
        while self._abertas:
            self.saida.append(f"</{self._abertas.pop()}>")
        return "".join(self.saida)


def sanitizar_documento_html(html: str) -> str:
    """Devolve so o conteudo seguro de um HTML de documento."""
    if not html:
        return ""
    s = _SaneadorDocumento()
    s.feed(html)
    s.close()
    return s.resultado()


__all__ = ["sanitizar_documento_html", "TAGS_PERMITIDAS"]
