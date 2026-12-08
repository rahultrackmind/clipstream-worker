export class MediaError extends Error {
  readonly permanent = true;
  constructor(message: string) {
    super(message);
    this.name = "MediaError";
  }
}
