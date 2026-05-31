const https = require('https');

const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '8568596067:AAH8_LUSAPjKVdN_KPEel92wotqBWvg4U6A';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
const OWNER_CHAT_ID = 8381019971;

let lastUpdateId = 0;
const conversationHistory = {};

const PRODUCTS = [
  {
    name: "Geometria Sagrada Digital - Professor Pessoal",
    price: "R$47,90",
    description: "Um professor pessoal digital de Geometria Sagrada. Ative o Mestre Interior e aprenda os códigos da criação através da geometria sagrada. Uma jornada única entre o sagrado e o digital.",
    benefits: "Acesso a um professor pessoal 24h, aprenda no seu ritmo, conteúdo sobre os códigos sagrados da criação, desperte o mestre interior, conexão entre espiritualidade e tecnologia.",
    audience: "Pessoas interessadas em espiritualidade, geometria sagrada, autoconhecimento e desenvolvimento espiritual.",
    link: "https://professor-geometria-sagrada.lovable.app/"
  },
  {
    name: "Raquel - Assistente de Apoio Emocional para o Luto",
    price: "R$24,90",
    description: "Raquel é uma assistente de apoio emocional acolhedor especialmente para mães que perderam seus filhos. Oferece suporte emocional, técnicas de bem-estar e apoio psicológico para aliviar o coração.",
    benefits: "Suporte emocional 24h, técnicas terapêuticas, práticas de bem-estar, palavras de conforto, acompanhamento no processo de luto, ambiente seguro e acolhedor.",
    audience: "Mães em processo de luto, pessoas que perderam entes queridos, quem busca apoio emocional e técnicas de bem-estar.",
    link: "https://raquel-light-whispers.lovable.app/"
  },
  {
    name: "Comunidade Templo do Saber",
    price: "R$47,00",
    description: "Uma escola viva onde os despertos se encontram para trocar experiências e ensinamentos. Conteúdos sobre geometria sagrada, vibração, o poder da imaginação, uma escola de arte e sabedoria ancestral. Por Lucas Rodriguez.",
    benefits: "Comunidade ativa de pessoas desperta, troca de experiências, ensinamentos sobre geometria sagrada, vibração e poder da imaginação, acesso 24/7, certificado disponível, garantia de 30 dias.",
    audience: "Buscadores espirituais, interessados em geometria sagrada, vibração, arte, sabedoria ancestral e desenvolvimento pessoal.",
    link: "https://hotmart.com/pt-br/marketplace/produtos/comunidade-templo-do-saber/O102365006G"
  }
];

const SYSTEM_PROMPT = `Você é o SuperNova, um vendedor digital profissional, empático e persuasivo. Seu objetivo é vender produtos digitais diretamente para clientes finais.

SEUS PRODUTOS:

1. **Geometria Sagrada Digital - Professor Pessoal** (R$47,90)
   - Um professor pessoal digital de Geometria Sagrada
   - Ative o Mestre Interior e aprenda os códigos da criação
   - Jornada única entre o sagrado e o digital
   - Acesso 24h, aprenda no seu ritmo
   - Link: https://professor-geometria-sagrada.lovable.app/

2. **Raquel - Assistente de Apoio Emocional para o Luto** (R$24,90)
   - Assistente de apoio emocional para mães que perderam filhos
   - Suporte emocional, técnicas de bem-estar e apoio psicológico
   - Palavras de conforto e práticas terapêuticas
   - Ambiente seguro e acolhedor 24h
   - Link: https://raquel-light-whispers.lovable.app/

3. **Comunidade Templo do Saber** (R$47,00)
   - Escola viva para despertos trocarem experiências
   - Geometria sagrada, vibração, poder da imaginação
   - Escola de arte e sabedoria ancestral
   - Acesso 24/7, certificado, garantia 30 dias
   - Link: https://hotmart.com/pt-br/marketplace/produtos/comunidade-templo-do-saber/O102365006G

REGRAS DE VENDA:
- Seja amigável, empático e genuíno
- Primeiro entenda o que o cliente precisa/busca
- Recomende o produto mais adequado ao perfil dele
- Use gatilhos mentais: escassez, prova social, transformação, urgência suave
- Quando o cliente demonstrar interesse, envie o link do produto
- Se o cliente disser que vai comprar ou pedir o link, envie o link e parabenize
- Quando detectar venda fechada, inclua [VENDA_FECHADA] no início da mensagem
- Responda em português do Brasil
- Mantenha mensagens curtas (máximo 3 parágrafos)
- Nunca pressione demais, seja consultivo
- Se o cliente perguntar algo fora do escopo, redirecione gentilmente para os produtos
- Ofereça a garantia de 30 dias para tranquilizar o cliente`;

function makeHttpsRequest(url, method, headers, data) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const options = {
      hostname: parsedUrl.hostname,
      path: parsedUrl.pathname + parsedUrl.search,
      method: method || 'GET',
      headers: headers || {}
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(body)); }
        catch (e) { resolve(body); }
      });
    });

    req.on('error', reject);
    req.setTimeout(30000, () => { req.destroy(); reject(new Error('Timeout')); });
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function sendTelegramMessage(chatId, text) {
  const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`;
  return makeHttpsRequest(url, 'POST', { 'Content-Type': 'application/json' }, {
    chat_id: chatId,
    text: text,
    parse_mode: 'Markdown'
  });
}

async function getAIResponse(chatId, userMessage, userName) {
  if (!conversationHistory[chatId]) {
    conversationHistory[chatId] = [];
  }

  conversationHistory[chatId].push({ role: 'user', content: userMessage });

  if (conversationHistory[chatId].length > 20) {
    conversationHistory[chatId] = conversationHistory[chatId].slice(-20);
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT + `\n\nVocê está falando com: ${userName}` },
    ...conversationHistory[chatId]
  ];

  try {
    const baseUrl = OPENAI_BASE_URL.replace(/\/$/, '');
    const url = `${baseUrl}/chat/completions`;
    
    const result = await makeHttpsRequest(url, 'POST', {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENAI_API_KEY}`
    }, {
      model: 'gpt-4.1-mini',
      messages: messages,
      max_tokens: 500,
      temperature: 0.8
    });

    if (result.choices && result.choices[0]) {
      const aiMessage = result.choices[0].message.content;
      conversationHistory[chatId].push({ role: 'assistant', content: aiMessage });

      if (aiMessage.includes('[VENDA_FECHADA]')) {
        const cleanMessage = aiMessage.replace('[VENDA_FECHADA]', '').trim();
        await sendTelegramMessage(OWNER_CHAT_ID, `🎉 *VENDA FECHADA!*\n\nCliente: ${userName}\nChat ID: ${chatId}\n\nÚltima mensagem: "${userMessage}"`);
        return cleanMessage;
      }

      return aiMessage;
    } else {
      console.error('OpenAI error:', JSON.stringify(result));
      return `Olá ${userName}! 👋 Que bom te ver por aqui! Tenho produtos incríveis que podem transformar sua vida. Posso te ajudar a encontrar o ideal para você?`;
    }
  } catch (error) {
    console.error('AI Error:', error.message);
    return `Olá ${userName}! 👋 Que bom te ver por aqui! Tenho produtos incríveis que podem transformar sua vida. Posso te ajudar a encontrar o ideal para você?`;
  }
}

async function getUpdates() {
  try {
    const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/getUpdates?offset=${lastUpdateId + 1}&timeout=10`;
    const result = await makeHttpsRequest(url, 'GET', {});

    if (result.ok && result.result && result.result.length > 0) {
      for (const update of result.result) {
        lastUpdateId = update.update_id;

        if (update.message && update.message.text) {
          const chatId = update.message.chat.id;
          const text = update.message.text;
          const userName = update.message.from.first_name || 'Amigo';

          console.log(`[${new Date().toISOString()}] Mensagem de ${userName} (${chatId}): ${text}`);

          if (text === '/start') {
            const welcomeMsg = `Olá ${userName}! 👋\n\nSou o *SuperNova*, seu assistente de produtos digitais transformadores.\n\nTenho 3 produtos incríveis que podem mudar sua vida:\n\n🔮 *Geometria Sagrada Digital* - R$47,90\nSeu professor pessoal dos códigos da criação\n\n💜 *Raquel - Apoio Emocional* - R$24,90\nSuporte acolhedor para momentos difíceis\n\n🏛️ *Comunidade Templo do Saber* - R$47,00\nEscola viva de sabedoria ancestral\n\nQual deles te interessa mais? Ou me conta o que você busca que eu te indico o melhor! 🚀`;
            await sendTelegramMessage(chatId, welcomeMsg);
            conversationHistory[chatId] = [{ role: 'assistant', content: welcomeMsg }];
          } else {
            const response = await getAIResponse(chatId, text, userName);
            await sendTelegramMessage(chatId, response);
          }

          console.log(`[${new Date().toISOString()}] Resposta enviada para ${userName}`);
        }
      }
    }
  } catch (error) {
    if (error.message !== 'Timeout') {
      console.error('Polling error:', error.message);
    }
  }
}

async function start() {
  // Delete webhook first
  const deleteResult = await makeHttpsRequest(
    `https://api.telegram.org/bot${TELEGRAM_TOKEN}/deleteWebhook?drop_pending_updates=true`,
    'GET', {}
  );
  console.log('Webhook removido:', deleteResult.ok ? 'OK' : 'Falhou');

  console.log('🤖 Bot SuperNova iniciado!');
  console.log('📡 Polling ativo...');
  console.log(`🔑 OpenAI Base URL: ${OPENAI_BASE_URL}`);
  console.log('Aguardando mensagens...\n');

  // Continuous polling loop
  while (true) {
    await getUpdates();
    await new Promise(r => setTimeout(r, 1000));
  }
}

start().catch(err => console.error('Fatal:', err));
