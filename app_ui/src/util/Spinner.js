export function addSpinner () {
  const spinnerContainer = document.createElement('div')
  spinnerContainer.className = 'spinner-container'

  const spinner = document.createElement('div')
  spinner.className = 'spinner-border'
  spinner.setAttribute('role', 'status')

  const spinnerText = document.createElement('span')
  spinnerText.className = 'visually-hidden'
  spinnerText.innerText = 'Loading...'

  spinner.appendChild(spinnerText)
  spinnerContainer.appendChild(spinner)

  document.body.appendChild(spinnerContainer)

  return spinnerContainer
}

export function removeSpinner (spinnerContainer) {
  if (spinnerContainer && spinnerContainer.parentNode) {
    setTimeout(() => {
      spinnerContainer.parentNode.removeChild(spinnerContainer)
    }, 100)
  }
}
