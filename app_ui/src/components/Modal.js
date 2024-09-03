import React, { useState, useEffect, useRef } from 'react'
import { Modal, Button, Table } from 'react-bootstrap'
import Notification from '../util/NotificationLabels'
import { addSpinner, removeSpinner } from '../util/Spinner'
import axiosClient from '../middleware/Client'

import '../CommonCSS/Modal.css'

const CustomModal = ({ show, handleClose, profiles }) => {
  const [collectedProfiles, setCollectedProfiles] = useState([])
  const [loading, setLoading] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 500
  const containerRef = useRef(null)

  useEffect(() => {
    setCollectedProfiles(profiles)
  }, [profiles])

  const handleRefreshData = async () => {
    const spinner = addSpinner()
    try {
      setLoading(true)
      const newProfiles = await fetchProfiles(currentPage)

      const { addedProfiles, removedProfiles } = diffProfiles(
        collectedProfiles,
        newProfiles
      )

      if (addedProfiles.length === 0 && removedProfiles.length === 0) {
        Notification('info', 'Loaded from cache. No new data collected')
      } else {
        const updatedProfiles = [...newProfiles]
        setCollectedProfiles(updatedProfiles)
        Notification('success', 'Data updated successfully')

        if (newProfiles.length === pageSize) {
          setCurrentPage(prevPage => prevPage + 1)
        }

        if (containerRef.current) {
          containerRef.current.scrollTo({
            top:
              containerRef.current.scrollHeight -
              containerRef.current.clientHeight,
            behavior: 'smooth'
          })
        }
      }
    } catch (error) {
      console.error('Error fetching data:', error)
      Notification('error', 'Failed to fetch data')
    } finally {
      setLoading(false)
      removeSpinner(spinner)
    }
  }

  const fetchProfiles = async page => {
    const response = await axiosClient.post(
      '/saleforce/api/v1/get-collected-profiles',
      {
        save_to_fs: true,
        save_to_cloud: false,
        page: page,
        pageSize: pageSize
      }
    )

    return response.data.data
  }

  const diffProfiles = (oldProfiles, newProfiles) => {
    const addedProfiles = newProfiles.filter(
      newProfile =>
        !oldProfiles.some(
          oldProfile =>
            JSON.stringify(oldProfile) === JSON.stringify(newProfile)
        )
    )

    const removedProfiles = oldProfiles.filter(
      oldProfile =>
        !newProfiles.some(
          newProfile =>
            JSON.stringify(newProfile) === JSON.stringify(oldProfile)
        )
    )

    return { addedProfiles, removedProfiles }
  }

  return (
    <Modal
      show={show}
      onHide={handleClose}
      backdrop='static'
      keyboard={false}
      centered
      dialogClassName='modal-xl custom-modal'
    >
      <Modal.Header closeButton>
        <Modal.Title className='w-100 text-center'>Run Crawler</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className='scrollable-content' ref={containerRef}>
          <div className='table-responsive'>
            <Table striped bordered hover>
              <thead>
                <tr>
                  <th>Index</th>
                  <th>Profile Objects</th>
                </tr>
              </thead>
              <tbody>
                {collectedProfiles && collectedProfiles.length > 0 ? (
                  collectedProfiles.map((profile, index) => (
                    <tr key={index}>
                      <td>{index + 1}</td>
                      <td>{JSON.stringify(profile)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan='2' className='text-center'>
                      No profiles found
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant='secondary' onClick={handleClose}>
          Close
        </Button>
        <Button
          variant='btn-outline-success'
          className='btn-outline-success'
          onClick={handleRefreshData}
          disabled={loading}
        >
          {loading ? 'Refreshing...' : 'Refresh data'}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

export default CustomModal
