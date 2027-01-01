// Shapes the API returns. No server code here, so browser components can import them.
export type Topic = { id: string; name: string; icon: string; general: boolean };
export type QuestionSet = { id: string; name: string; topicId: string; general: boolean; origin: "manual" | "csv" | "ai" };
