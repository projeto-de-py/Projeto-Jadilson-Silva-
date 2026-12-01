import { useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui";
import { converterArquivoEmHtml, tituloDoArquivo } from "@/lib/importarDocumento";

export function useImportarDocumento({ criarDocumento, destino }) {
  const navegar = useNavigate();
  const { toast } = useToast();

  return async function importar(evento) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!arquivo) return;

    try {
      const html = await converterArquivoEmHtml(arquivo);
      if (html === null) {
        toast({
          tipo: "info",
          titulo: "Formato não editável",
          descricao: "PDF não pode ser editado. Envie o arquivo em .docx, .txt ou .html.",
        });
        return;
      }
      const documento = criarDocumento({
        titulo: tituloDoArquivo(arquivo),
        area: "geral",
        tipo: "Documento importado",
        html: html || "<p></p>",
        ...destino,
      });
      toast({ tipo: "sucesso", titulo: "Documento importado" });
      navegar(`/documentos/${documento.id}`);
    } catch {
      toast({ tipo: "erro", titulo: "Não foi possível ler o arquivo" });
    }
  };
}
