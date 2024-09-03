import React, { useState, useRef, useEffect } from 'react'
import { Table, Form, Button } from 'react-bootstrap'
import Notification from '../util/NotificationLabels'
import axiosClient from '../middleware/Client'
import { addSpinner, removeSpinner } from '../util/Spinner'
import CustomModal from './Modal'

export const ProfileTable = ({ urls }) => {
  const jsonContainerRef = useRef(null)

  return (
    <div>
      <h5 style={{ opacity: '0.7', fontFamily: 'sans-serif' }}>
        {urls.length > 0
          ? `Found ${urls.length} regional endpoints`
          : 'Regional endpoints will show up below'}
      </h5>
      <Table striped bordered hover className='shadow-sm'>
        <thead>
          <tr style={{ opacity: '0.8', textAlign: 'center' }}>
            <th>Select</th>
            <th>URL</th>
            <th>Max Depth</th>
            <th>Run</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {urls.map((url, index) => (
            <ProfileTableRow
              key={url}
              url={url}
              index={index}
              jsonContainerRef={jsonContainerRef}
            />
          ))}
        </tbody>
      </Table>
    </div>
  )
}

export const ProfileTableRow = ({ url, index, jsonContainerRef }) => {
  const [maxDepth, setMaxDepth] = useState(1)
  const [runType, setRunType] = useState('set')
  const [isSelected, setIsSelected] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [collectedProfiles, setCollectedProfiles] = useState([])
  const [urls, setUrls] = useState([])
  const [initialSettings, setInitialSettings] = useState({
    maxDepth: 1,
    runType: 'set'
  })

  useEffect(() => {
    setInitialSettings({ maxDepth, runType })
  }, [])

  const handleRadioChange = event => {
    const value = event.target.value
    setRunType(value)
    if (value === 'full' || value === 'useDefaults') {
      setMaxDepth(null)
    } else {
      setMaxDepth(1)
    }
  }

  const handleMaxDepthChange = event => {
    setMaxDepth(event.target.value === '' ? '' : parseInt(event.target.value))
  }

  const handleRunProfileClick = async () => {
    if (!isSelected) {
      Notification('warning', 'You must select this profile to run it')
      return
    }

    const spinner = addSpinner()

    try {
      let response
      const config = {
        use_proxy: true,
        regional_property_total_count: maxDepth,
        url_index: index
      }

      if (runType === 'full') {
        response = await axiosClient.post('/saleforce/api/v1/collect_ta_urls', {
          ...config
        })
      } else if (runType === 'set') {
        response = await axiosClient.post('/saleforce/api/v1/collect_ta_urls', {
          ...config
        })
      } else if (runType === 'useDefaults') {
        const localConfigs = JSON.parse(localStorage.getItem('configs')) || {}
        response = await axiosClient.post('/saleforce/api/v1/collect_ta_urls', {
          regional_property_total_count:
            localConfigs.regional_property_total_count,
          ...localConfigs,
          ...config
        })
      }

      setUrls(response.data.data)
      Notification('success', 'Successfully fetched data')
      setInitialSettings({ maxDepth, runType })
    } catch (error) {
      console.error('Error fetching data:', error)
      Notification('error', 'Failed to fetch data')
    } finally {
      removeSpinner(spinner)
    }
  }

  const handleRunBuildProfiles = async () => {
    if (!isSelected) {
      Notification('warning', 'You must select this profile to run it')
      return
    }

    const spinner = addSpinner()

    try {
      await axiosClient.post(
        'http://localhost:5001/saleforce/api/v1/collect-ta-property-profiles',
        {
          save_to_fs: true,
          save_to_cloud: false
        }
      )

      Notification(
        'success',
        'The crawling process to collect property profiles has started and could take some time to finish'
      )
    } catch (error) {
      console.error('Error during profile collection and retrieval:', error)
      Notification('error', 'Failed to collect and retrieve profiles')
    } finally {
      removeSpinner(spinner)
    }
  }

  const handleGetCollectedProfiles = async () => {
    if (!isSelected) {
      Notification('warning', 'You must select this profile to run it')
      return
    }
    const spinner = addSpinner()

    setShowModal(true)

    try {
      const response = await axiosClient.post(
        'http://localhost:5001/saleforce/api/v1/get-collected-profiles',
        {
          save_to_fs: true,
          save_to_cloud: false,
          page: 1,
          pageSize: 500
        }
      )

      const profiles = response.data.data
      setCollectedProfiles(profiles)

      if (response.data.data.length) {
        Notification('success', 'Profiles collected and retrieved successfully')
      } else {
        Notification('warning', 'No data was collected')
      }
    } catch (error) {
      console.error('Error during profile collection and retrieval:', error)
      Notification('error', 'Failed to collect and retrieve profiles')
    } finally {
      removeSpinner(spinner)
    }
  }

  const handleCloseModal = () => {
    setShowModal(false)
  }

  const handleCheckboxChange = () => {
    setIsSelected(!isSelected)
  }

  return (
    <>
      <tr>
        <td>
          <Form.Check
            type='checkbox'
            className='border-rounded'
            style={{ opacity: '0.8', textAlign: 'center' }}
            checked={isSelected}
            onChange={handleCheckboxChange}
          />
        </td>
        <td className='url-cell'>
          <a
            href={url}
            style={{
              opacity: '0.9',
              fontFamily: 'revert-layer',
              fontStyle: 'italic',
              margin: 'auto',
              display: 'flex',
              alignItems: 'center'
            }}
            target='_blank'
            rel='noreferrer'
          >
            {url}
          </a>
        </td>
        <td>
          <Form.Control
            type='number'
            className='custom-input shadow-sm'
            style={{ opacity: '0.8', textAlign: 'center' }}
            value={maxDepth === null ? '' : maxDepth}
            onChange={handleMaxDepthChange}
            disabled={runType === 'full' || runType === 'useDefaults'}
            min={1}
          />
        </td>
        <td>
          <Form.Check
            type='radio'
            name={`runType-${url}`}
            label='Full run'
            value='full'
            checked={runType === 'full'}
            onChange={handleRadioChange}
          />
          <Form.Check
            type='radio'
            name={`runType-${url}`}
            label='Set depth'
            value='set'
            checked={runType === 'set'}
            onChange={handleRadioChange}
          />
          <Form.Check
            type='radio'
            name={`runType-${url}`}
            label='Use defaults'
            value='useDefaults'
            checked={runType === 'useDefaults'}
            onChange={handleRadioChange}
          />
        </td>
        <td className='action-btn flex flex-column'>
          <Button
            className='shadow w-100 mb-2 overflow-hidden p-2  btn btn-outline-secondary'
            style={{ opacity: '0.8', textAlign: 'center' }}
            variant='btn btn-outline-secondary'
            onClick={handleRunProfileClick}
          >
            Collect Profile Endpoints
          </Button>
          <Button
            className='shadow w-100 mb-2 overflow-hidden p-2  btn btn-outline-secondary'
            style={{ opacity: '0.8', textAlign: 'center' }}
            variant='btn btn-outline-secondary'
            onClick={handleRunBuildProfiles}
          >
            Run Profile Crawler
          </Button>
          <Button
            className='shadow w-100 mb-2 overflow-hidden p-2  btn btn-outline-secondary'
            style={{ opacity: '0.8', textAlign: 'center' }}
            variant='btn btn-outline-secondary'
            onClick={handleGetCollectedProfiles}
          >
            Examin Saved Profiles
          </Button>
        </td>
      </tr>
      <CustomModal
        show={showModal}
        handleClose={handleCloseModal}
        profiles={collectedProfiles}
      />
      {urls.length > 0 && (
        <tr className='bg-transparent'>
          <td colSpan='5'>
            <div className='property-url-container bg-transparent'>
              <table className='table table-striped table-bordered bg-transparent'>
                <thead>
                  <tr>
                    <th>Index</th>
                    <th>URL</th>
                  </tr>
                </thead>
                <tbody>
                  {urls.map((url, index) => {
                    const cleanedUrl = url.endsWith(',')
                      ? url.slice(0, -1)
                      : url

                    return (
                      <tr key={index}>
                        <td>{index + 1}</td>
                        <td>
                          <a
                            href={cleanedUrl}
                            className='text-black'
                            target='_blank'
                            rel='noopener noreferrer'
                          >
                            {cleanedUrl}
                          </a>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
