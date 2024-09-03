import React, { useState, useRef } from 'react'
import { Row, Col, Form, Button } from 'react-bootstrap'
import Notification from '../util/NotificationLabels'
import axiosClient from '../middleware/Client'
import { addSpinner, removeSpinner } from '../util/Spinner'
import '../Collective/App.css'

function SearchForm ({ setUrls }) {
  const [region, setRegion] = useState('')
  const [prevRegion, setPrevRegion] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const searchInputRef = useRef(null)
  const jsonContainerRef = useRef(null)

  const fetchRegionalBaseUrl = async () => {
    const spinnerContainer = addSpinner()
    try {
      if (!region.trim()) {
        throw new Error('Search keyword required!')
      }

      setLoading(true)
      setPrevRegion(region)

      const response = await axiosClient.post(
        '/saleforce/api/v1/get-regional-base-url',
        { region },
        {
          params: { region }
        }
      )

      if (response.status === 404) {
        Notification('warning', `No results found for this search in ${region}`)
        console.error('Network response was not ok')
        return
      }
      if (!response.status === 200) {
        throw new Error('Network response was not ok')
      }

      const data = await response.data

      if (data.status === 'success' && data.isDone) {
        Notification(
          'success',
          `These are the available tripAdvisor endpoints in ${region}`
        )
        setUrls(data.message.split(',').map(url => url.trim()))
      } else {
        Notification('warning', 'Data fetched with warnings!')
      }
    } catch (error) {
      setError(error.message)
      Notification('danger', error.message)
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
      removeSpinner(spinnerContainer)
    }
  }

  const handleFindUrlClick = async () => {
    if (loading || region === prevRegion) {
      return
    }

    // Remove existing data container if present
    if (jsonContainerRef.current) {
      jsonContainerRef.current.remove()
      jsonContainerRef.current = null
    }

    try {
      await fetchRegionalBaseUrl()
    } catch (error) {
      console.error('Error in handleFindUrlClick:', error)
    }
  }

  const handleClearSearchClick = () => {
    setRegion('')
    setError('')
    setUrls([])
    setLoading(false)
    setPrevRegion('')
    searchInputRef.current.focus()
  }

  const handleInputChange = event => {
    setRegion(event.target.value)
  }

  return (
    <Form style={{ width: '100%', padding: '20px 0' }}>
      <Row className='align-items-end justify-content-between'>
        <Col md={6}>
          <Form.Group controlId='reviewSite'>
            <Form.Label>Search Google</Form.Label>
            <Form.Control
              ref={searchInputRef}
              type='text'
              placeholder='Enter target region...'
              className='custom-input'
              value={region}
              onChange={handleInputChange}
            />
          </Form.Group>
        </Col>
        <Col md={6} className='d-flex justify-content-end mt-2'>
          <Button
            variant='success'
            className={`mr-2 shadow success ${
              region === prevRegion ? 'disabled' : ''
            }`}
            style={{ marginRight: '10px' }}
            onClick={handleFindUrlClick}
            disabled={loading || region === prevRegion}
          >
            {loading ? 'Searching...' : 'Find BaseUrl'}
          </Button>
          <Button
            className='shadow btn-outline-secondary'
            variant='btn-outline-secondary'
            onClick={handleClearSearchClick}
          >
            Clear Search
          </Button>
        </Col>
      </Row>
    </Form>
  )
}

export default SearchForm
