export class LocalDemoModelAdapter {
  constructor() {}
  async generateResponse(context: any, message: string) {
    return { reply: "Generated reply" };
  }
}
