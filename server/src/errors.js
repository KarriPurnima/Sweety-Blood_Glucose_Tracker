/** An error that should be sent to the client with a specific status and message. */
class HttpError extends Error {
  constructor(status, message, field) {
    super(message);
    this.status = status;
    this.field = field; // optional: which form field the message is about
  }
}

module.exports = { HttpError };
