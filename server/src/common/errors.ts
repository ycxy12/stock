export class AppError extends Error {
  code: number;
  constructor(message: string, code = 400) {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

export class NotFoundError extends AppError {
  constructor(message = "资源不存在") {
    super(message, 404);
    this.name = "NotFoundError";
  }
}
