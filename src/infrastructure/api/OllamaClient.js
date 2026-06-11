export class OllamaClient {
    baseUrl;
    model;
    constructor(baseUrl = 'http://127.0.0.1:11434', model = 'qwen2.5-coder:7b') {
        this.baseUrl = baseUrl;
        this.model = model;
    }
    setConfig(baseUrl, model) {
        this.baseUrl = baseUrl;
        this.model = model;
    }
    async chat(messages, tools) {
        const payload = {
            model: this.model,
            messages,
            stream: false,
        };
        if (tools && tools.length > 0) {
            payload.tools = tools;
        }
        const response = await fetch(`${this.baseUrl}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!response.ok) {
            throw new Error(`Ollama API Error: ${response.statusText}`);
        }
        return response.json();
    }
}
