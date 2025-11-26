import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateAnnouncerCommentary = async (winnerName: string, loserName: string): Promise<string> => {
  try {
    const prompt = `
      Você é um narrador de briga de internet e fofoca, narrando o desfecho de uma confusão viral que aconteceu em um barracão/terreira.
      Os personagens são:
      1. "O Terno" (Um rapaz de camisa preta e calça social, indignado).
      2. "A Cobra" (Uma figura de turbante, barba e vestido brilhoso roxo, debochada).
      
      O vencedor foi: "${winnerName}".
      O perdedor foi: "${loserName}".

      Gere uma frase de vitória curta, engraçada e com gírias de internet/gay (máximo 20 palavras).
      Contexto: Foi uma baixaria, quebraram copos, teve gritaria de "eu sou cobra" e "me solta".
      
      Se "A Cobra" ganhou: Fale sobre veneno, que ela é a maior, ou mande beijo.
      Se "O Terno" ganhou: Fale que ele não deitou, que acabou a palhaçada ou "olha o vidro".
      
      Responda APENAS com a frase.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text.trim();
  } catch (error) {
    console.error("Gemini commentary failed:", error);
    return `${winnerName} FEZ UM ESCÂNDALO E VENCEU! BABADO!`;
  }
};