const MESSAGES = require('./messages')

module.exports = {
  MESSAGES,
  ...require('./endpoints'),
  ...require('./tables')
}
