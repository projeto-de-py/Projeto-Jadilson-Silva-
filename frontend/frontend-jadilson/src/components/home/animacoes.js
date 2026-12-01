import { spring } from "@/lib/motion";

export const variantesDaPagina = {
  oculto: {},
  visivel: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } },
};

export const variantesDeEntrada = {
  oculto: { opacity: 0, y: 14 },
  visivel: { opacity: 1, y: 0, transition: spring.gentle },
};
