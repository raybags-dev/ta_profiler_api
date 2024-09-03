import '../Collective/App.css'

const Notification = (type, message) => {
  // Remove any existing notification
  const existingNotification = document.querySelector('.notification')
  if (existingNotification) {
    existingNotification.remove()
  }

  // Create a new notification element
  const notification = document.createElement('div')
  notification.className = `notification ${type}`
  notification.innerText = message

  // Append the notification to the body
  document.body.appendChild(notification)

  // Remove the notification after 3 seconds
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.1s forwards'
    setTimeout(() => {
      notification.remove()
    }, 100)
  }, 3000)
}

export default Notification
