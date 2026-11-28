import {checkGeminiModel, geminiConfig} from '../server/gemini.mjs';

const config = geminiConfig();
if (!config) {
  console.error('Thiếu GEMINI_API_KEY hoặc GEMINI_MODEL hợp lệ trong cấu hình server.');
  process.exitCode = 1;
} else {
  try {
    const result = await checkGeminiModel(config);
    console.log('Model ' + result.model + (result.generateContent ? ' có hỗ trợ generateContent.' : ' không báo hỗ trợ generateContent.'));
    if (!result.generateContent) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
