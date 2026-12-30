/* ============================================================
   ÚNICO ARQUIVO QUE VOCÊ PRECISA EDITAR
   Mesmo projeto Firebase do site Producao: bases e acessos são os mesmos.
   Estes valores são públicos por natureza: quem protege os dados
   são as regras do arquivo firestore.rules.
   ============================================================ */
const firebaseConfig = {
  apiKey: "AIzaSyAk50_Tia_LnL3J_-cT5XhPVcdNb-ARAzI",
  authDomain: "producao-sp.firebaseapp.com",
  projectId: "producao-sp",
  storageBucket: "producao-sp.firebasestorage.app",
  messagingSenderId: "494837219843",
  appId: "1:494837219843:web:739f3519fda3bac5e3c436"
};

// E-mail do gestor: carrega a base e libera os acessos.
// Se trocar aqui, troque também no firestore.rules.
const EMAIL_GESTOR = "olhovivoabcmogi@gmail.com";

// Nome do site
const NOME_SITE = "Painel do Núcleo de Inteligência";

// Meta de PU por técnico: usada no Atingimento e no GAP OVER
const META_DEFAULT = 3;        // valor usado quando ainda não há meta salva
let META_PU = META_DEFAULT;    // o gestor muda na própria tela; fica salvo em painel/config
// Produção baixa: técnico com PU acima de zero e abaixo deste valor
const PU_BAIXA = 1.6;
// Site onde ficam os acessos, as bases e o "Sem cadastro"
const SITE_PRODUCAO = "../Producao/";
// Empresa dos técnicos da planilha ABERTURA DE HORÁRIO.
// Se um dia a planilha tiver a coluna EMPRESA, vale o que estiver nela.
const EMPRESA_CADASTRO = "ICOMON";

// Dados (base, PU, cadastro, metas, planejamento) ficam SÓ no navegador de cada
// pessoa; nada é publicado para os outros. O login continua no Firebase.
const DADOS_LOCAIS = true;

const NOME_REGIONAL = "Regional São Paulo Capital";
