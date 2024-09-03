import React, { useState } from 'react'
import { Modal, Button, Form } from 'react-bootstrap'
import axiosClient from '../middleware/Client'
import { fetchConfigurations } from '../middleware/ConfigLoader'
import Notification from '../util/NotificationLabels'
import { addSpinner, removeSpinner } from '../util/Spinner'

const CONFIGS_STORAGE_KEY = 'app_configs'
const CONFIGS_TIMESTAMP_KEY = 'configs_timestamp'

function ConfigButton () {
  const [show, setShow] = useState(false)
  const [configs, setConfigs] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [localConfigs, setLocalConfigs] = useState({})
  const [previousConfigs, setPreviousConfigs] = useState({})

  const handleClose = () => {
    setShow(false)
    setError(null)
  }

  const fetchAndUpdateConfigs = async () => {
    const fetchedConfigs = await fetchConfigurations()
    setConfigs(fetchedConfigs)
    setLocalConfigs(fetchedConfigs)
    setPreviousConfigs(fetchedConfigs)
    localStorage.setItem(CONFIGS_STORAGE_KEY, JSON.stringify(fetchedConfigs))
    localStorage.setItem(CONFIGS_TIMESTAMP_KEY, Date.now())
    Notification('success', 'Configurations loaded')
    setShow(true)
    setError(null)
  }

  const handleShow = async () => {
    setLoading(true)
    setError(null)
    const spinner = addSpinner()

    try {
      const cachedConfigs = localStorage.getItem(CONFIGS_STORAGE_KEY)
      const cachedTimestamp = localStorage.getItem(CONFIGS_TIMESTAMP_KEY)

      if (cachedConfigs && cachedTimestamp) {
        const elapsedTime = Date.now() - cachedTimestamp
        if (elapsedTime < 60000) {
          // 1 minute in milliseconds
          const parsedConfigs = JSON.parse(cachedConfigs)
          setConfigs(parsedConfigs)
          setLocalConfigs(parsedConfigs)
          setPreviousConfigs(parsedConfigs)
          Notification('success', 'Configurations loaded from cache')
          setShow(true)
          setError(null)
          return
        }
      }

      await fetchAndUpdateConfigs()
    } catch (err) {
      setError('Error fetching configurations')
      Notification('error', 'Failed to load configurations')
      console.error(err)
    } finally {
      setLoading(false)
      removeSpinner(spinner)
    }
  }

  const handleChange = (key, value) => {
    setLocalConfigs({
      ...localConfigs,
      [key]: value
    })
  }

  const handleSave = async () => {
    const spinner = addSpinner() // Add spinner

    // Compare localConfigs with previousConfigs
    if (JSON.stringify(localConfigs) === JSON.stringify(previousConfigs)) {
      Notification('warning', 'No changes detected')
      removeSpinner(spinner)
      return
    }

    try {
      await axiosClient.post(
        '/saleforce/api/v1/set-configurations',
        localConfigs
      )
      Notification('success', 'Configurations saved')
      setPreviousConfigs(localConfigs) // Update previous configs after successful save
      localStorage.setItem(CONFIGS_STORAGE_KEY, JSON.stringify(localConfigs)) // Update local storage
      setError(null) // Clear any existing error after successful save
      handleClose()
    } catch (error) {
      console.error('Error saving configs:', error)
      setError('Error saving configurations')
      Notification('warning', 'Failed to save configurations')
    } finally {
      removeSpinner(spinner)
    }
  }

  const formatLabel = label => {
    return label.replace(/_/g, ' ').replace(/\b\w/g, char => char.toUpperCase())
  }

  return (
    <>
      <Button variant='secondary' onClick={handleShow}>
        Configurations
      </Button>

      {error && <div className='pt-3 text-danger'>{error}</div>}

      <Modal show={show} onHide={handleClose}>
        <Modal.Header closeButton>
          <Modal.Title>Application settings</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {configs &&
            Object.keys(configs).map(key => {
              const value = localConfigs[key]
              const label = formatLabel(key)
              if (typeof value === 'boolean') {
                return (
                  <Form.Group className='mb-4' key={key} controlId={key}>
                    <Form.Check
                      type='switch'
                      className='mb-1 mt-1'
                      id={key}
                      label={label}
                      checked={value}
                      onChange={e => handleChange(key, e.target.checked)}
                    />
                  </Form.Group>
                )
              } else {
                return (
                  <Form.Group className='mb-1 mt-1' key={key} controlId={key}>
                    <Form.Label>{label}</Form.Label>
                    <Form.Control
                      className='mb-1 mt-1'
                      type='text'
                      value={value}
                      onChange={e => handleChange(key, e.target.value)}
                    />
                  </Form.Group>
                )
              }
            })}
        </Modal.Body>
        <Modal.Footer>
          <Button variant='secondary' onClick={handleClose}>
            Close
          </Button>
          <Button variant='primary' onClick={handleSave}>
            Save Configurations
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}

export default ConfigButton
