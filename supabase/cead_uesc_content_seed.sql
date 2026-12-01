-- ============================================================================
-- cead_uesc_content_seed.sql
-- Conteúdo institucional real do CEAD UESC (migrado do portal anterior)
-- ============================================================================

-- 1. Atualizar configurações institucionais
UPDATE public.site_settings
SET
  institution_name = 'CEAD UESC — Centro de Estudos do Atlântico e das Diásporas Africanas',
  short_name = 'CEAD UESC',
  tagline = 'Intensificar pesquisas sobre diáspora e experiências africanas no Atlântico, aproximando esse conhecimento da linguagem escolar e da comunidade em geral.',
  about_summary = 'O Centro de Estudos do Atlântico e das Diásporas Africanas da Universidade Estadual de Santa Cruz (CEAD) atua no planejamento, gestão, execução e divulgação de atividades de pesquisa, ensino e extensão em História e áreas afins, em conformidade com a Resolução CONSEPE UESC nº 23, de 13 de maio de 2016.',
  history_text = 'O Grupo de Pesquisa Estudos do Atlântico e da Diáspora Africana (GPEADA), credenciado no CNPq e certificado pela UESC em 2005, propôs a criação do CEAD como desdobramento de suas atividades de pesquisa e extensão. Instituído pela Resolução CONSEPE UESC nº 23/2016, fundamenta-se nas Leis 10.639/03 e 11.645/08.',
  objectives_text = 'Promover a indissociabilidade entre ensino, pesquisa e extensão; constituir acervos documentais e bibliográficos sobre histórias do Atlântico e diásporas africanas; preservar e divulgar a memória histórica e sociocultural; executar projetos integrados com pós-graduação (PPGH-UESC), iniciação científica, docência e extensão; e desenvolver formação continuada para a Educação Básica e centros de documentação.',
  contact_email = 'cead@uesc.br',
  contact_phone = '(73) 3680-5000',
  address = 'Universidade Estadual de Santa Cruz — Rodovia Jorge Amado, Km 16, Salobrinho, Ilhéus - BA, 45662-900'
WHERE id = 1;

-- 2. Núcleos e Linhas de Pesquisa
INSERT INTO public.research_lines (title, slug, summary, description, coordinator_name, display_order, is_active) VALUES
  (
    'Núcleo de Pesquisa — História do Atlântico e Diáspora Africana',
    'nucleo-de-pesquisa',
    'Coordena projetos de investigação sobre história atlântica, diáspora africana, economia, sociedade, cultura e relações étnico-raciais, integrado ao PPGH-UESC e à iniciação científica.',
    'Temas centrais: História do Atlântico, Diáspora Africana e implementação das Leis 10.639/03 e 11.645/08.',
    'CEAD UESC / PPGH',
    1,
    true
  ),
  (
    'Núcleo de Extensão e Formação Continuada',
    'nucleo-de-extensao',
    'Promove cursos, oficinas, seminários e formação continuada para professores da Educação Básica, comunidades tradicionais e sociedade civil.',
    'Articula demandas com escolas, sindicatos, associações de bairro e cooperativas, com foco em Educação para as relações étnico-raciais e Patrimônio cultural.',
    'Núcleo de Extensão CEAD',
    2,
    true
  ),
  (
    'Setor de Acervos e Documentação',
    'setor-de-acervos-e-documentacao',
    'Responsável por levantar, selecionar, preservar e disponibilizar acervos institucionais, documentos de associações de trabalhadores, comunidades tradicionais e fontes históricas.',
    'Atua na catalogação de arquivos históricos, memória social e fontes orais e escritas relacionadas ao Atlântico e à diáspora africana.',
    'Setor de Acervos CEAD',
    3,
    true
  ),
  (
    'Observatório de História Digital (OBHD) e Observatório Atlante',
    'observatorios-obhd-e-atlante',
    'Núcleos voltados à pesquisa e divulgação de fontes históricas digitais, acervos virtuais, dinâmicas do Atlântico Sul e metodologias digitais de ensino.',
    'Integra o Observatório Atlantess (2020), o Observatório de História Digital — OBHD (2023) e a rede MARE.',
    'CEAD UESC',
    4,
    true
  )
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  summary = EXCLUDED.summary,
  description = EXCLUDED.description;

-- 3. Pesquisadores
INSERT INTO public.researchers (full_name, role_title, category, institution, academic_degree, research_area, bio, display_order, is_published)
SELECT * FROM (VALUES
  ('Flávio Gonçalves dos Santos', 'Pesquisador / Coordenação', 'coordenacao', 'UESC — PPGH', 'Doutorado em História', 'História do Atlântico, Diáspora Africana, Candomblé e Portos', 'Professor e pesquisador vinculado ao GPEADA, PPGH-UESC e CEAD, com estudos sobre cultura afro-brasileira, portos atlânticos e relações sociais na Bahia.', 1, true),
  ('Laila Brichta', 'Pesquisadora', 'pesquisador', 'UESC', 'Doutorado em História', 'Atlântico Sul, Angola, Migrações e História Contemporânea', 'Pesquisadora do CEAD com estudos sobre o Atlântico Sul, Moçâmedes (Angola), educação, cultura e ensino de história.', 2, true),
  ('Rafael dos Santos Barros', 'Pesquisador', 'pesquisador', 'UESC', 'Doutorado em História', 'História Colonial, Capitania dos Ilhéus e Fronteiras', 'Pesquisador dedicado à história colonial da Capitania dos Ilhéus, populações indígenas, sertanismo e conflitos territoriais.', 3, true),
  ('L. M. S. Baldoino', 'Pesquisador(a)', 'pesquisador', 'UESC', 'História Regional', 'História Econômica e Transportes no Sul da Bahia', 'Pesquisador(a) dedicado(a) à história econômica regional, modais de transporte e economia cacaueira no sul da Bahia.', 4, true),
  ('Kátia Vinhático Pontes', 'Colaboradora', 'colaborador', 'UESC', 'Pesquisa Histórica', 'História Regional e Infraestrutura no Sul da Bahia', 'Colaboradora em pesquisas sobre modais de transporte e desenvolvimento regional na Bahia.', 5, true)
) AS v(full_name, role_title, category, institution, academic_degree, research_area, bio, display_order, is_published)
WHERE NOT EXISTS (
  SELECT 1 FROM public.researchers r WHERE r.full_name = v.full_name
);

-- 4. Projetos institucionais
INSERT INTO public.research_projects (title, slug, summary, description, coordinator_name, status, start_year, funding_agency, is_featured, is_published) VALUES
  (
    'Planejamento Anual de Atividades (PAA) e Diagnóstico Participativo',
    'planejamento-anual-atividades-paa',
    'Levantamento democrático de demandas sobre registros históricos das experiências atlânticas e afrodiaspóricas (séc. XVI-XX) junto a acervos, escolas e comunidades.',
    'Estruturado em 3 etapas: 01) Diagnóstico junto a acervos institucionais, associações de trabalhadores, comunidades tradicionais, escolas e sindicatos; 02) Definição de ações extensíveis e qualificação; 03) Elaboração do Plano de Trabalho Anual com autoavaliação participativa.',
    'Coordenação CEAD UESC',
    'em_andamento',
    2026,
    'UESC / Fomento',
    true,
    true
  ),
  (
    'Projeto de Extensão Inter Locuções (DFCH/DCIE)',
    'projeto-extensao-inter-locucoes',
    'Diálogos entre universidade e comunidade voltados à difusão da história e cultura afro-brasileira e indígena.',
    'Iniciado em 2009 junto ao DFCH/DCIE – UESC, promovendo oficinas, debates e aproximação com a Educação Básica.',
    'GPEADA / CEAD UESC',
    'em_andamento',
    2009,
    'UESC',
    true,
    true
  ),
  (
    'Observatório de História Digital (OBHD) e Atlas da Memória Afro-Brasileira',
    'observatorio-historia-digital-atlas',
    'Pesquisa e disponibilização de fontes históricas digitais, mapeamento patrimonial e metodologias digitais para o ensino de história atlântica.',
    'Articula acervos digitais, cartografia histórica e ferramentas abertas de preservação documental.',
    'CEAD UESC',
    'em_andamento',
    2023,
    'CEAD / UESC',
    true,
    true
  )
ON CONFLICT (slug) DO NOTHING;

-- 5. Eventos da Agenda CEAD (PAA)
INSERT INTO public.news (title, slug, summary, content, kind, event_date, event_location, is_published, published_at) VALUES
  (
    'Diagnóstico participativo: levantamento de acervos institucionais e comunitários',
    'diagnostico-participativo-acervos-2026',
    'Levantamento participativo de acervos institucionais e comunitários coordenado pelo Setor de Acervos e Documentação do CEAD.',
    'Atividade integrante do Planejamento Anual de Atividades (PAA) do CEAD UESC.\n\nCoordenação: Setor de Acervos e Documentação do CEAD.\nHorário: 9h às 17h.\nModalidade: Planejamento Anual presencial e virtual.',
    'evento',
    '2026-08-15T09:00:00-03:00',
    'Sala CEAD / UESC + plataforma virtual',
    true,
    '2026-07-01T10:00:00-03:00'
  ),
  (
    'Oficina: "Histórias do Atlântico e Diáspora Africana na Educação Básica"',
    'oficina-historias-atlantico-educacao-basica-2026',
    'Formação continuada promovida pelo Núcleo de Extensão CEAD (carga horária: 8h).',
    'Oficina voltada a docentes e pesquisadores sobre metodologias e fontes para o ensino das Leis 10.639/03 e 11.645/08.\n\nFacilitadores: Prof. Flávio Gonçalves, Profa. Laila Brichta.\nParceria: Núcleo de Extensão CEAD | Carga horária: 8h.',
    'evento',
    '2026-09-22T09:00:00-03:00',
    'Núcleo de Extensão CEAD — UESC',
    true,
    '2026-07-02T10:00:00-03:00'
  ),
  (
    'Workshop: "Fontes documentais para a diáspora africana no sul da Bahia"',
    'workshop-fontes-documentais-sul-bahia-2026',
    'Workshop presencial aberto a pesquisadores, professores da rede básica e comunidade no Auditório Jorge Amado – UESC.',
    'Público-alvo: pesquisadores, professores da rede básica e comunidade em geral.\nLocal: Auditório Jorge Amado – UESC.\nModalidade: Presencial.',
    'evento',
    '2026-10-10T09:00:00-03:00',
    'Auditório Jorge Amado – UESC',
    true,
    '2026-07-03T10:00:00-03:00'
  )
ON CONFLICT (slug) DO NOTHING;

-- 6. Publicações: Livros, Coletâneas, Anais e Artigos Acadêmicos (2006–2025)
INSERT INTO public.publications (title, authors, publication_type, venue, year, abstract, is_published)
SELECT * FROM (VALUES
  -- Livros / Coletâneas / Anais / Traduções
  ('Portos e cidades: movimentos portuários', 'Flávio Gonçalves dos Santos (Org.)', 'livro', 'Editora UESC · 312 p.', 2023, 'Coletânea sobre história marítima, portos atlânticos e diáspora africana.', true),
  ('100 anos de Jorge Amado: História, Literatura e Cultura', 'Flávio Gonçalves dos Santos (Org.)', 'livro', 'Editora UESC · 320 p.', 2022, 'Coletânea comemorativa reunindo estudos históricos, literários e culturais.', true),
  ('Patrimonio Cultural Africano Atlántico', 'German Santana Pérez (Dir.)', 'livro', 'ULPGC · Ediciones', 2022, 'Coletânea internacional sobre patrimônio cultural africano no espaço atlântico.', true),
  ('Economia e Cultura do Candomblé na Bahia', 'Flávio Gonçalves dos Santos (Org.)', 'anais', 'CEAD · 280 p. (Colóquio Internacional)', 2021, 'Anais de colóquio internacional dedicados à economia e cultura do Candomblé.', true),
  ('Ciudades Portuarias en el Atlántico', 'Hernández, Castillo & Oliveira (Coord.)', 'livro', 'L''Harmattan · Polis', 2021, 'Coletânea sobre cidades portuárias no mundo atlântico.', true),
  ('Brasília, Moçambique e Musango Bíblico: Trânsitos sociais e troncos culturais no sul da África', 'Flávio Gonçalves dos Santos', 'livro', 'FAPERJ · FGV Editora', 2020, 'Estudo sobre trânsitos sociais e troncos culturais no sul da África.', true),
  ('Os sertões em movimento', 'Santos, Rodrigues & Brichta (Org.)', 'livro', 'Editora UESC · 248 p.', 2019, 'Coletânea interdisciplinar sobre sertões, dinâmicas sociais e história.', true),
  ('Presença Intelectual Africana', 'Cheikh Anta Diop', 'livro', 'CEAD · 196 p. (Tradução)', 2018, 'Edição traduzida pelo CEAD de obra clássica de Cheikh Anta Diop.', true),

  -- Artigos acadêmicos (2025–2006)
  ('O sul da Bahia e o cacau: modais de transporte na primeira metade do século XX', 'Santos, Flávio Gonçalves dos; Pontes, Kátia Vinhático; Baldoino, L. M. S.', 'artigo', 'Revista de História da UEG, v. 14, p. 1-27', 2025, '', true),
  ('Tão bom como tão bom: discursos afro-brasileiros, racismo e projeto de nação na Bahia (1889-1937)', 'Santos, Flávio Gonçalves dos', 'artigo', 'Revista de História Regional, v. 29, p. 1-33', 2024, '', true),
  ('A Sociedade Anônima Auto Viação Sul Bahiana - AVSB e a construção da estrada de rodagem Ilhéus-Itabuna (1922-1932)', 'Baldoino, L. M. S.', 'artigo', 'Faces da História, v. 10, p. 57-80', 2023, '', true),
  ('Gaspar Rodrigues Adorno e João Rodrigues Adorno: ser sertanista é um negócio de família', 'Barros, R. S.', 'artigo', 'Revista de História (Salvador), v. 10, p. 1', 2023, '', true),
  ('Projetos e anti-projetos de colonização no sertão da Capitania dos Ilhéus: índios, colonos e a expansão da fronteira colonial', 'Barros, Rafael dos Santos', 'artigo', 'Fronteiras: Revista de História, v. 25, p. 55-88', 2023, '', true),
  ('A face financeira da desvalorização-valorização do café brasileiro (1898-1913)', 'Fonseca, T. V. M.; Baldoino, L. M. S.', 'artigo', 'Dia-Logos (Rio de Janeiro), v. 17, p. 09', 2023, '', true),
  ('O movimento rodoviário no sul da Bahia: a estrada Ilhéus-Itabuna e o escoamento do cacau (1922-1935)', 'Baldoino, L. M. S.', 'artigo', 'História e Economia, v. 27, p. 50-62', 2022, '', true),
  ('Uma alegoria do sistema capitalista: Representações da sociedade cacaueira no filme Os deuses e os mortos (1970), de Ruy Guerra', 'Roseno, Michael S.; Brichta, Laila', 'artigo', 'Faces da História, v. 9, p. 164-185', 2022, '', true),
  ('A circulação de saberes e representações dos negros na cultura escrita de João Ribeiro na modernidade', 'Assis, C. F.; Santos, Flávio Gonçalves dos', 'artigo', 'Revista Maracanã, v. 1, p. 235-259', 2021, '', true),
  ('A implantação e consolidação do modal rodoviário no Brasil', 'Baldoino, L. M. S.; Pontes, Kátia Vinhático', 'artigo', 'Revista Historiador, v. 14, p. 93', 2021, '', true),
  ('Afro-brasileiros: nacionalismo e formação da identidade cultural sob a perspectiva pós-colonial', 'Assis, C. F.; Gonçalves, Flávio', 'artigo', 'Trivium, v. 7, p. 124', 2020, '', true),
  ('Two paths: the port and work options in the south of Bahia between 1872 and 1940', 'Santos, Flávio Gonçalves dos', 'artigo', 'Almanack, v. 1, p. 205-238', 2019, '', true),
  ('História marítima e portuária em revista', 'Rodrigues, Jaime; Santos, Flávio Gonçalves dos', 'artigo', 'Almanack, v. 1, p. 1-7', 2019, '', true),
  ('Economía y actividad pesquera en el Atlántico Sur: el caso de Moçâmedes en el siglo XIX', 'Brichta, Laila', 'artigo', 'Almanack, v. 21, p. 273', 2019, '', true),
  ('Índios escravizados na Bahia setecentista: apenas uma questão de terminologia', 'Barros, Rafael dos Santos', 'artigo', 'Especiaria (UESC), v. 18, p. 124-150', 2019, '', true),
  ('Puertos y ciudades del Atlántico medio: Análisis comparado entre Salvador de Bahía (Brasil) y Las Palmas de Gran Canaria (España)', 'González Morales, Alejandro; Ramón Ojeda, Antonio A.; Gonçalves dos Santos, Flavio', 'artigo', 'Revista Tiempo&Economía, v. 5, p. 17-40', 2018, '', true),
  ('Uma travessia para Moçâmedes: migrações atlânticas e a criação de uma cidade no sul de Angola no século XIX', 'Brichta, Laila', 'artigo', 'Batey: Revista Cubana de Antropología Cultural, v. 11, p. 34-50', 2018, '', true),
  ('Sin hojas, no hay orishas: Confluencias entre la cultura material y la cultura simbólica en los cultos a los orishás (1850-1937)', 'Santos, Flávio Gonçalves dos', 'artigo', 'Batey. Revista Cubana de Antropología Sociocultural, v. 10, p. 56-71', 2017, '', true),
  ('Antônio de Couros Carneiro: sociedade em Guerra nos Ilhéus, 1624-1673', 'De Carvalho, Jocélio; Barros, Rafael dos Santos', 'artigo', 'Escritas: Revista do Curso de História de Araguaína, v. 7, p. 56', 2016, '', true),
  ('A Baía do Pontal - Ilhéus: relações do porto com a cidade (1911-1971)', 'Santos, Flávio Gonçalves dos', 'artigo', 'Revista Crítica Histórica, v. 7, p. 1-19', 2016, '', true),
  ('Apresentação Dossiê Histórias do Atlântico e Diáspora Africana', 'Santos, Flávio Gonçalves dos; Macedo, M. R.', 'artigo', 'Revista Crítica Histórica, v. 7, p. 1', 2016, '', true),
  ('Homens da Fronteira: índios, capitães e sertanismo na Ilhéus setecentista', 'Barros, R. S.', 'artigo', 'Historien (Petrolina), v. 3, p. 137-152', 2016, '', true),
  ('Territórios em disputa: conflitos pela posse e uso da terra do aldeamento de Nossa Senhora dos Remédios', 'Barros, R. S.', 'artigo', 'Cadernos do LEPAARQ (UFPEL), v. 13, p. 5-30', 2016, '', true),
  ('Da imposição à Vocação: A economia da capitania dos Ilhéus nos circuitos mercantis', 'Barros, R. S.', 'artigo', 'Revista Eletrônica História em Reflexão (UFGD), v. 9, p. 1', 2015, '', true),
  ('Da letra da Lei às práticas coloniais: índios administrados e colonos na Capitania de Ilhéus', 'Barros, R. S.', 'artigo', 'Escritas, v. 6, p. 165', 2014, '', true),
  ('Reflexões sobre educação e cultura hegemônica em Angola e no Brasil em meados do século XX', 'Brichta, Laila', 'artigo', 'Revista Dialética, v. 4, p. 1', 2013, '', true),
  ('Projeto de Ensino Aportes para implementação das Leis 10.639/03 e 11.645/08-UESC: um relato de experiências', 'Lessa, C. S.; Fernandes, M. S.; Santos, Flávio Gonçalves dos', 'artigo', 'Revista ELO - Diálogos em Extensão, v. 2, p. 1-118', 2013, '', true),
  ('O Custo de uma Devoção: Horas de Trabalho e Itens de um Ritual do Candomblé no início do século XX', 'Santos, Flávio Gonçalves dos', 'artigo', 'Revista Crítica Histórica, v. 3, p. 198-216', 2012, '', true),
  ('Índios Gueren na Sesmaria dos Jesuítas: arranjos e conflitos na Barra do Rio de Contas', 'Barros, R. S.', 'artigo', 'Historien (Petrolina), v. 1, p. 85', 2012, '', true),
  ('Resenha: Filme-Documentário A Negação do Brasil', 'Santos, Flávio Gonçalves dos', 'artigo', 'Revista Kàwé, v. 1, p. 53-55', 2009, '', true),
  ('História e cultura afro-brasileira na educação básica: origens e implicações da lei 10639/2003', 'Santos, Flávio Gonçalves dos', 'artigo', 'Cadernos do CEAS, v. 225, p. 35-51', 2007, '', true),
  ('Uma Leitura Histórica de El Otoño del Patriarca', 'Brichta, Laila', 'artigo', 'Seara (Salvador. Online), v. 1, p. 1-9', 2006, '', true)
) AS v(title, authors, publication_type, venue, year, abstract, is_published)
WHERE NOT EXISTS (
  SELECT 1 FROM public.publications p WHERE p.title = v.title AND p.year = v.year
);
