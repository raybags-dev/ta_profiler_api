import React, { useState } from 'react'
import { styled } from '@mui/material/styles'
import { Container } from 'react-bootstrap'
import ConfigButton from '../components/ConfigButton'
import NavBar from '../components/PageNavbar'
import SearchForm from '../components/PageSearchForm'
import { ProfileTable } from '../components/MainpageProfileTable'
import './App.css'

const Root = styled('div')(({ theme }) => ({
  flexGrow: 1
}))

const App = () => {
  const [urls, setUrls] = useState([])
  return (
    <Root>
      <div>
        <NavBar />
        <Container
          fluid
          style={{ backgroundColor: '#f8f9fa', padding: '10px' }}
        >
          <h3
            style={{
              fontFamily: 'serif',
              padding: '2rem 0 2rem 0',
              backgroundColor: 'rgba(149,212,229, .05)',
              marginBottom: '2rem',
              borderRadius: '.2rem',
              textAlign: 'center'
            }}
          >
            Tripadvisor Profiler
          </h3>
          <ConfigButton />
          <SearchForm setUrls={setUrls} />
          <ProfileTable urls={urls} />
        </Container>
      </div>
    </Root>
  )
}

export default App
