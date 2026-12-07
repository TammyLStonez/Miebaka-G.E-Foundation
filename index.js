import MissionxVision from './constants.constants.js'

const Vision = document.getElementById('vision')

Vision.appendChild(MissionxVision.map(({name, body}) => (
    <>
    <div key={id}>
        <h2>{name}</h2>
        <p>{body}</p>
    </div>
    </>
)))