import nodemailer from 'nodemailer'

// Returns a function that sends an email. It doesn't wait for the result, so that how long
// a request takes doesn't show whether an address has an account.
export function createMailer({ smtpUrl, emailFrom }) {
  if (!smtpUrl) {
    return ({ to, subject, text }) => console.log(`\n--- Email to ${to}: ${subject}\n${text}\n---\n`)
  }
  const transport = nodemailer.createTransport(smtpUrl)
  return ({ to, subject, text }) => {
    transport.sendMail({ from: emailFrom, to, subject, text }).catch((error) => {
      console.error(`Email "${subject}" was not sent: ${error.message}`)
    })
  }
}
