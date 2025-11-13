-- Limpa as tabelas e reinicia as sequências de ID
TRUNCATE llm_extractions, offer_images, categoria, supermercado, produtos_oficiais, produtos_aliases, precos, estado_conservacao, rede RESTART IDENTITY CASCADE;

-- Inserir Estados de Conservação
INSERT INTO estado_conservacao (nome) VALUES
  ('Congelado'), ('Resfriado'), ('In Natura'), ('Fresco'), ('Conserva');

-- Inserir Categorias
INSERT INTO categoria (nome, descricao) VALUES
  ('Alimentos', 'Produtos alimentícios em geral.'),
  ('Bazar', 'Itens diversos para casa e uso pessoal.'),
  ('Bebês', 'Produtos para cuidados e alimentação de bebês.'),
  ('Bebidas', 'Bebidas não alcoólicas.'),
  ('Bebidas alcoólicas', 'Bebidas com teor alcoólico.'),
  ('Bomboniere', 'Doces, balas, chocolates e salgadinhos.'),
  ('Carnes', 'Cortes de carne bovina, suína, aves e peixes.'),
  ('Farináceos', 'Produtos à base de farinha e amido.'),
  ('Hortifruti', 'Frutas, verduras, legumes e ovos.'),
  ('Laticínios e frios', 'Produtos lácteos, queijos e embutidos.'),
  ('Limpeza', 'Produtos para limpeza doméstica e de roupas.'),
  ('Padaria e matinais', 'Pães, bolos, cafés e itens para o café da manhã.'),
  ('Perfumaria', 'Produtos de higiene pessoal e beleza.'),
  ('Pet e jardinagem', 'Produtos para animais de estimação e jardinagem.'),
  ('Sobremesas', 'Doces, pudins, gelatinas e itens de confeitaria.'),
  ('Vida saudável', 'Produtos dietéticos, naturais e orgânicos.');

-- Inserir Redes de Supermercado
INSERT INTO rede (nome) VALUES
  ('Rede Bom Preço'),
  ('Mercado Central Group'),
  ('Varejão Econômico'),
  ('Compre Bem Brasil');

-- Inserir 10 Supermercados
INSERT INTO supermercado (nome, cidade, bairro, cep, rede_id) VALUES
  ('Supermercado Preço Bom - Centro', 'São Paulo', 'Centro', '01000-000', (SELECT id FROM rede WHERE nome = 'Rede Bom Preço')),
  ('Supermercado Preço Bom - Paulista', 'São Paulo', 'Bela Vista', '01310-100', (SELECT id FROM rede WHERE nome = 'Rede Bom Preço')),
  ('Mercado Central - Copacabana', 'Rio de Janeiro', 'Copacabana', '22000-000', (SELECT id FROM rede WHERE nome = 'Mercado Central Group')),
  ('Mercado Central - Barra', 'Rio de Janeiro', 'Barra da Tijuca', '22640-102', (SELECT id FROM rede WHERE nome = 'Mercado Central Group')),
  ('Varejão da Economia - Savassi', 'Belo Horizonte', 'Savassi', '30110-000', (SELECT id FROM rede WHERE nome = 'Varejão Econômico')),
  ('Varejão da Economia - Lourdes', 'Belo Horizonte', 'Lourdes', '30160-030', (SELECT id FROM rede WHERE nome = 'Varejão Econômico')),
  ('Compre Bem - Barra', 'Salvador', 'Barra', '40140-000', (SELECT id FROM rede WHERE nome = 'Compre Bem Brasil')),
  ('Compre Bem - Pituba', 'Salvador', 'Pituba', '41830-000', (SELECT id FROM rede WHERE nome = 'Compre Bem Brasil')),
  ('Rede Sul', 'Porto Alegre', 'Moinhos de Vento', '90570-000', NULL),
  ('Norte Forte Atacado', 'Manaus', 'Ponta Negra', '69037-000', NULL);

-- Inserir Produtos Oficiais

-- Categoria: Alimentos
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Arroz comum e especial', 'Arroz de diversos tipos', (SELECT id FROM categoria WHERE nome = 'Alimentos')),
('Açúcar', 'Açúcar refinado, cristal, etc.', (SELECT id FROM categoria WHERE nome = 'Alimentos')),
('Azeites', 'Azeites de oliva extra virgem, etc.', (SELECT id FROM categoria WHERE nome = 'Alimentos')),
('Enlatados e conservas', 'Milho, ervilha, atum, sardinha, etc.', (SELECT id FROM categoria WHERE nome = 'Alimentos')),
('Feijão', 'Feijão carioca, preto, etc.', (SELECT id FROM categoria WHERE nome = 'Alimentos')),
('Massas', 'Macarrão, lasanha, etc.', (SELECT id FROM categoria WHERE nome = 'Alimentos')),
('Molhos', 'Molho de tomate, maionese, ketchup, etc.', (SELECT id FROM categoria WHERE nome = 'Alimentos')),
('Óleos', 'Óleo de soja, girassol, etc.', (SELECT id FROM categoria WHERE nome = 'Alimentos')),
('Sal', 'Sal refinado, grosso, etc.', (SELECT id FROM categoria WHERE nome = 'Alimentos')),
('Sopas e cremes', 'Sopas e cremes prontos', (SELECT id FROM categoria WHERE nome = 'Alimentos')),
('Vinagres', 'Vinagre de álcool, maçã, etc.', (SELECT id FROM categoria WHERE nome = 'Alimentos'));

-- Categoria: Bazar
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Acessórios encartelado', 'Pequenos acessórios em cartelas', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Camping', 'Itens para acampamento', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Churrasco', 'Utensílios para churrasco', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Decoração', 'Itens de decoração para casa', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Descartáveis e festa', 'Copos, pratos, talheres descartáveis e itens de festa', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Descartáveis cozinha', 'Descartáveis para uso na cozinha', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Duchas e lâmpadas', 'Duchas, chuveiros e lâmpadas', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Garrafas e pratos térm', 'Garrafas e pratos térmicos', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Panelas', 'Panelas de diversos tipos', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Plásticos', 'Utensílios de plástico', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Produtos automotivos', 'Produtos para limpeza e manutenção de carros', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Utilidades domésticas', 'Diversas utilidades para o lar', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Vidros', 'Copos, jarras e outros utensílios de vidro', (SELECT id FROM categoria WHERE nome = 'Bazar')),
('Viagem', 'Malas e acessórios de viagem', (SELECT id FROM categoria WHERE nome = 'Bazar'));

-- Categoria: Bebês
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Alimentação infantil', 'Papinhas, leites e outros alimentos para bebês', (SELECT id FROM categoria WHERE nome = 'Bebês')),
('Colônias e loções', 'Colônias e loções para bebês', (SELECT id FROM categoria WHERE nome = 'Bebês')),
('Condicionador', 'Condicionador infantil', (SELECT id FROM categoria WHERE nome = 'Bebês')),
('Fraldas', 'Fraldas descartáveis', (SELECT id FROM categoria WHERE nome = 'Bebês')),
('Lenço, pomada e talco', 'Lenços umedecidos, pomadas para assadura e talcos', (SELECT id FROM categoria WHERE nome = 'Bebês')),
('Shampoo e sabonete', 'Shampoo e sabonete infantil', (SELECT id FROM categoria WHERE nome = 'Bebês'));

-- Categoria: Bebidas
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Águas', 'Água mineral com e sem gás', (SELECT id FROM categoria WHERE nome = 'Bebidas')),
('Chá pronto e água de c', 'Chás prontos para beber e água de coco', (SELECT id FROM categoria WHERE nome = 'Bebidas')),
('Energéticos', 'Bebidas energéticas', (SELECT id FROM categoria WHERE nome = 'Bebidas')),
('Refrigerantes', 'Refrigerantes de diversos sabores', (SELECT id FROM categoria WHERE nome = 'Bebidas')),
('Refresco em pó', 'Refresco em pó para preparo', (SELECT id FROM categoria WHERE nome = 'Bebidas')),
('Suco concentrado', 'Suco concentrado para diluir', (SELECT id FROM categoria WHERE nome = 'Bebidas')),
('Suco pronto', 'Sucos prontos para beber', (SELECT id FROM categoria WHERE nome = 'Bebidas'));

-- Categoria: Bebidas alcoólicas
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Aguardente, saquês e t', 'Aguardentes, saquês e tequilas', (SELECT id FROM categoria WHERE nome = 'Bebidas alcoólicas')),
('Catuabas', 'Catuabas de diversos sabores', (SELECT id FROM categoria WHERE nome = 'Bebidas alcoólicas')),
('Cervejas', 'Cervejas pilsen, lager, etc.', (SELECT id FROM categoria WHERE nome = 'Bebidas alcoólicas')),
('Cervejas especiais', 'Cervejas artesanais e especiais', (SELECT id FROM categoria WHERE nome = 'Bebidas alcoólicas')),
('Conhaque, licor e rum', 'Conhaques, licores e runs', (SELECT id FROM categoria WHERE nome = 'Bebidas alcoólicas')),
('Espumantes', 'Espumantes nacionais e importados', (SELECT id FROM categoria WHERE nome = 'Bebidas alcoólicas')),
('Gin', 'Gin de diversas marcas', (SELECT id FROM categoria WHERE nome = 'Bebidas alcoólicas')),
('Vinhos importados', 'Vinhos importados de diversos países', (SELECT id FROM categoria WHERE nome = 'Bebidas alcoólicas')),
('Vinhos nacionais', 'Vinhos produzidos no Brasil', (SELECT id FROM categoria WHERE nome = 'Bebidas alcoólicas')),
('Vodkas e ices', 'Vodkas e bebidas ice', (SELECT id FROM categoria WHERE nome = 'Bebidas alcoólicas')),
('Whisky', 'Whisky de diversas marcas', (SELECT id FROM categoria WHERE nome = 'Bebidas alcoólicas'));

-- Categoria: Bomboniere
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Balas', 'Balas de diversos sabores', (SELECT id FROM categoria WHERE nome = 'Bomboniere')),
('Bombons', 'Bombons de chocolate', (SELECT id FROM categoria WHERE nome = 'Bomboniere')),
('Chocolates', 'Tabletes e barras de chocolate', (SELECT id FROM categoria WHERE nome = 'Bomboniere')),
('Doces', 'Doces diversos', (SELECT id FROM categoria WHERE nome = 'Bomboniere')),
('Gomas e drops', 'Gomas de mascar e drops', (SELECT id FROM categoria WHERE nome = 'Bomboniere')),
('Salgadinhos e batatas', 'Salgadinhos e batatas fritas', (SELECT id FROM categoria WHERE nome = 'Bomboniere'));

-- Categoria: Carnes
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Aves congeladas e resf', 'Aves congeladas e resfriadas', (SELECT id FROM categoria WHERE nome = 'Carnes')),
('Carne bovina', 'Cortes de carne bovina', (SELECT id FROM categoria WHERE nome = 'Carnes')),
('Carne suína', 'Cortes de carne suína', (SELECT id FROM categoria WHERE nome = 'Carnes')),
('Peixes', 'Peixes frescos e congelados', (SELECT id FROM categoria WHERE nome = 'Carnes'));

-- Categoria: Farináceos
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Derivados do milho', 'Fubá, canjica, etc.', (SELECT id FROM categoria WHERE nome = 'Farináceos')),
('Farinha de mandioca', 'Farinha de mandioca crua e torrada', (SELECT id FROM categoria WHERE nome = 'Farináceos')),
('Farinha de trigo', 'Farinha de trigo para pães e bolos', (SELECT id FROM categoria WHERE nome = 'Farináceos')),
('Polvilho e amido', 'Polvilho doce, azedo e amido de milho', (SELECT id FROM categoria WHERE nome = 'Farináceos')),
('Tapioca', 'Massa pronta para tapioca', (SELECT id FROM categoria WHERE nome = 'Farináceos'));

-- Categoria: Hortifruti
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Alho', 'Alho fresco', (SELECT id FROM categoria WHERE nome = 'Hortifruti')),
('Folhagens', 'Alface, rúcula, etc.', (SELECT id FROM categoria WHERE nome = 'Hortifruti')),
('Frutas', 'Frutas da estação', (SELECT id FROM categoria WHERE nome = 'Hortifruti')),
('Frutas secas', 'Frutas desidratadas', (SELECT id FROM categoria WHERE nome = 'Hortifruti')),
('Legumes', 'Legumes frescos', (SELECT id FROM categoria WHERE nome = 'Hortifruti')),
('Ovos', 'Ovos brancos e vermelhos', (SELECT id FROM categoria WHERE nome = 'Hortifruti')),
('Temperos e condimentos', 'Temperos frescos', (SELECT id FROM categoria WHERE nome = 'Hortifruti')),
('Verduras', 'Verduras frescas', (SELECT id FROM categoria WHERE nome = 'Hortifruti'));

-- Categoria: Laticínios e frios
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Coalhada e sobremesas', 'Coalhadas e sobremesas lácteas', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Defumados', 'Produtos defumados', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Empanados e hambúrguer', 'Empanados e hambúrgueres congelados', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Iogurte e bebidas láct', 'Iogurtes e bebidas lácteas', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Leite fermentado', 'Leite fermentado', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Margarina e manteiga d', 'Margarinas e manteigas', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Massas frescas e pão d', 'Massas frescas e pão de alho', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Mortadelas', 'Mortadelas de diversos tipos', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Polpa de fruta', 'Polpas de fruta congeladas', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Pratos prontos congela', 'Pratos prontos congelados', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Presuntos', 'Presunto cozido, etc.', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Queijos', 'Queijos diversos', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Queijos mussarela e pr', 'Queijo mussarela e prato', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Requeijão cremoso', 'Requeijão cremoso', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Salames e lombos', 'Salames e lombos', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Salsichas', 'Salsichas', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Sorvetes', 'Sorvetes de massa e picolés', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios')),
('Vegetais congelados', 'Vegetais congelados', (SELECT id FROM categoria WHERE nome = 'Laticínios e frios'));

-- Categoria: Limpeza
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Alvejante e água sanit', 'Alvejantes e água sanitária', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Amaciantes', 'Amaciantes de roupas', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Aromatizador e purific', 'Aromatizadores e purificadores de ar', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Banheiro', 'Produtos para limpeza de banheiro', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Ceras e lustra móveis', 'Ceras e lustra móveis', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Desengordurante e sapo', 'Desengordurantes e saponáceos', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Detergentes', 'Detergentes para louça', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Esponjas e lã de aço', 'Esponjas e lã de aço', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Inseticidas', 'Inseticidas', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Limpador para piso', 'Limpadores para piso', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Luva e pano de limpeza', 'Luvas e panos de limpeza', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Multiuso e álcool', 'Limpadores multiuso e álcool', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Sabão em barra e pasta', 'Sabão em barra e em pasta', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Sabão em pó', 'Sabão em pó para roupas', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Sabão líquido', 'Sabão líquido para roupas', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Saco de lixo', 'Sacos de lixo', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Tira mancha', 'Produtos para tirar manchas', (SELECT id FROM categoria WHERE nome = 'Limpeza')),
('Vassouras e rodos', 'Vassouras e rodos', (SELECT id FROM categoria WHERE nome = 'Limpeza'));

-- Categoria: Padaria e matinais
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Achocolatados', 'Achocolatados em pó', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais')),
('Biscoitos de polvilho', 'Biscoitos de polvilho doces e salgados', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais')),
('Biscoitos doces', 'Biscoitos doces recheados, etc.', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais')),
('Biscoitos salgados', 'Biscoitos salgados cream cracker, etc.', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais')),
('Bolos', 'Bolos prontos', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais')),
('Cafés', 'Café em pó e em grãos', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais')),
('Cereais matinais', 'Cereais matinais', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais')),
('Chás', 'Chás em sachê', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais')),
('Erva mate e chimarrão', 'Erva mate para chimarrão e tereré', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais')),
('Geleias e mel', 'Geleias de frutas e mel', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais')),
('Leites', 'Leite UHT, em pó, etc.', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais')),
('Leites especiais', 'Leites vegetais, sem lactose, etc.', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais')),
('Pães', 'Pães de forma, pão francês, etc.', (SELECT id FROM categoria WHERE nome = 'Padaria e matinais'));

-- Categoria: Perfumaria
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Absorventes', 'Absorventes higiênicos', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Acessórios para banho', 'Esponjas e acessórios para banho', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Acessórios para cabelo', 'Pentes, escovas, etc.', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Algodão e hastes flexí', 'Algodão e hastes flexíveis', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Anticaspa', 'Shampoos e tratamentos anticaspa', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Barbeadores e loção', 'Barbeadores e loções pós-barba', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Condicionadores', 'Condicionadores para cabelo', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Creme finalizador e tr', 'Cremes finalizadores e de tratamento para cabelo', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Depilação', 'Cremes e ceras para depilação', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Desodorantes', 'Desodorantes aerossol, roll-on, etc.', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Esmaltes', 'Esmaltes de unhas', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Hidratantes e óleos co', 'Hidratantes e óleos corporais', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Higiene bucal', 'Creme dental, escova, fio dental, etc.', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Limpeza facial', 'Produtos para limpeza de pele', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Papel higiênico', 'Papel higiênico', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Preservativos', 'Preservativos', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Protetor solar e bronz', 'Protetores solares e bronzeadores', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Repelentes', 'Repelentes de insetos', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Sabonetes', 'Sabonetes em barra e líquidos', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Shampoo', 'Shampoos para cabelo', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Talco para pés', 'Talcos para os pés', (SELECT id FROM categoria WHERE nome = 'Perfumaria')),
('Tintura e alisante', 'Tinturas e alisantes para cabelo', (SELECT id FROM categoria WHERE nome = 'Perfumaria'));

-- Categoria: Pet e jardinagem
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Bifinhos e molhos', 'Bifinhos e molhos para pets', (SELECT id FROM categoria WHERE nome = 'Pet e jardinagem')),
('Jardinagem', 'Ferramentas e produtos para jardinagem', (SELECT id FROM categoria WHERE nome = 'Pet e jardinagem')),
('Ração para aves e roed', 'Ração para aves e roedores', (SELECT id FROM categoria WHERE nome = 'Pet e jardinagem')),
('Ração para cães', 'Ração para cães', (SELECT id FROM categoria WHERE nome = 'Pet e jardinagem')),
('Ração para gatos', 'Ração para gatos', (SELECT id FROM categoria WHERE nome = 'Pet e jardinagem'));

-- Categoria: Sobremesas
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Confeitaria', 'Itens de confeitaria', (SELECT id FROM categoria WHERE nome = 'Sobremesas')),
('Doces', 'Doces prontos', (SELECT id FROM categoria WHERE nome = 'Sobremesas')),
('Gelatinas', 'Gelatinas em pó', (SELECT id FROM categoria WHERE nome = 'Sobremesas')),
('Mistura para bolo', 'Misturas para bolo', (SELECT id FROM categoria WHERE nome = 'Sobremesas')),
('Pudim', 'Pudins prontos e misturas', (SELECT id FROM categoria WHERE nome = 'Sobremesas'));

-- Categoria: Vida saudável
INSERT INTO produtos_oficiais (nome, descricao, categoria_id) VALUES
('Adoçantes', 'Adoçantes', (SELECT id FROM categoria WHERE nome = 'Vida saudável')),
('Barra de cereal', 'Barras de cereal', (SELECT id FROM categoria WHERE nome = 'Vida saudável')),
('Chocolates diet', 'Chocolates diet', (SELECT id FROM categoria WHERE nome = 'Vida saudável')),
('Granolas', 'Granolas', (SELECT id FROM categoria WHERE nome = 'Vida saudável')),
('Naturais', 'Produtos naturais', (SELECT id FROM categoria WHERE nome = 'Vida saudável')),
('Produtos diet', 'Produtos dietéticos', (SELECT id FROM categoria WHERE nome = 'Vida saudável')),
('Produtos light', 'Produtos light', (SELECT id FROM categoria WHERE nome = 'Vida saudável'));